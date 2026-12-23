import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Search } from 'lucide-react';
import { api } from '../../lib/api.js';
import ImageField from '../../components/ImageField.jsx';
import {
  Alert,
  Badge,
  Empty,
  Field,
  Loader,
  Modal,
  Panel,
  useToast,
} from '../../components/ui.jsx';
import {
  CHARACTER_STATUS,
  FILM_STATUS,
  MISSION_STATUS,
  REGISTRATION_STATUS,
  ROLE_LABEL,
  TEAM_STATUS,
  TICKET_STATUS,
  fmtDateTime,
  toInputDateTime,
} from '../../lib/format.js';

const EXTRA_LABELS = {
  active: 'Hoạt động',
  locked: 'Đã khóa',
  public: 'Công khai',
  members: 'Chỉ thành viên',
  private: 'Riêng tư',
  official: 'Chính thức',
  standard: 'Thông thường',
  solo: 'Cá nhân',
  group: 'Nhóm',
  info: 'Thông tin',
  warning: 'Cảnh báo',
  critical: 'Khẩn cấp',
  mission: 'Nhiệm vụ',
  event: 'Sự kiện',
};

const TONES = {
  pending: 'warn',
  approved: 'ok',
  changes: 'danger',
  rejected: 'danger',
  cancelled: 'muted',
  completed: 'violet',
  active: 'ok',
  locked: 'danger',
  disbanded: 'muted',
  open: 'ok',
  closed: 'warn',
  running: 'info',
  finished: 'violet',
  archived: 'muted',
  draft: 'muted',
  preparing: 'muted',
  new: 'info',
  processing: 'warn',
  answered: 'ok',
  info: 'info',
  warning: 'warn',
  critical: 'danger',
  public: 'info',
  members: 'muted',
  private: 'danger',
  official: 'violet',
  standard: 'muted',
  admin: 'violet',
};

const LABEL_SOURCES = [FILM_STATUS, MISSION_STATUS, CHARACTER_STATUS, REGISTRATION_STATUS, TEAM_STATUS, TICKET_STATUS];

function labelFor(value) {
  if (value == null) return '—';
  for (const map of LABEL_SOURCES) if (map[value]) return map[value].label;
  return EXTRA_LABELS[value] || ROLE_LABEL[value] || String(value);
}

const emptyValue = (field) => {
  if (field.type === 'checkbox') return false;
  if (field.type === 'number') return '';
  if (field.type === 'select') return field.options?.[0]?.value ?? '';
  if (field.type === 'links') return '';
  return '';
};

const linksToText = (raw) => {
  try {
    const list = JSON.parse(raw || '[]');
    return (list || []).map((item) => `${item.label || 'Bài viết'} | ${item.url}`).join('\n');
  } catch {
    return '';
  }
};

export default function CollectionManager({ collection, collections, onChanged }) {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const hasStatus = collection.fields.some((field) => field.name === 'status');
  const statusOptions = collection.fields.find((field) => field.name === 'status')?.options || [];

  const load = useCallback(() => {
    setRows(null);
    api
      .get(`/admin/c/${collection.key}`, { q, status, page })
      .then((data) => {
        setRows(data.rows);
        setTotal(data.total);
        setPageSize(data.pageSize);
      })
      .catch((err) => {
        setRows([]);
        toast.error(err.message);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection.key, q, status, page]);

  useEffect(load, [load]);

  const openCreate = () => {
    const base = {};
    for (const field of collection.fields) base[field.name] = emptyValue(field);
    setEditing(null);
    setForm(base);
    setNote('');
    setError('');
    setOpen(true);
  };

  const openEdit = async (row) => {
    try {
      const data = await api.get(`/admin/c/${collection.key}/${row.id}`);
      const base = {};
      for (const field of collection.fields) {
        const raw = data.row[field.name];
        if (field.type === 'links') base[field.name] = linksToText(raw);
        else if (field.type === 'checkbox') base[field.name] = !!raw;
        else if (field.type === 'password') base[field.name] = '';
        else if (field.type === 'datetime') base[field.name] = toInputDateTime(raw);
        else base[field.name] = raw ?? emptyValue(field);
      }
      setEditing(data.row);
      setForm(base);
      setNote(data.row.review_note || '');
      setError('');
      setOpen(true);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const payload = {};
    for (const field of collection.fields) {
      let value = form[field.name];
      if (field.type === 'checkbox') value = value ? 1 : 0;
      if (field.type === 'number' && (value === '' || value === null)) value = null;
      if (['user', 'team', 'character'].includes(field.type)) value = value ? Number(value) : null;
      if (field.type === 'password' && !value) continue;
      if (field.type === 'datetime' && value) value = value.replace('T', ' ');
      payload[field.name] = value;
    }
    if (collection.key === 'characters' && note) payload.review_note = note;
    try {
      if (editing) await api.patch(`/admin/c/${collection.key}/${editing.id}`, payload);
      else await api.post(`/admin/c/${collection.key}`, payload);
      toast.success(editing ? 'Đã cập nhật dữ liệu.' : 'Đã tạo dữ liệu mới.');
      setOpen(false);
      load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const review = async (nextStatus) => {
    if (!editing) return;
    setBusy(true);
    try {
      const path = collection.key === 'characters' ? 'characters' : 'teams';
      await api.post(`/admin/${path}/${editing.id}/review`, { status: nextStatus, note });
      toast.success('Đã cập nhật trạng thái duyệt.');
      setOpen(false);
      load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      await api.del(`/admin/c/${collection.key}/${editing.id}`);
      toast.success('Đã xóa bản ghi.');
      setOpen(false);
      load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const pages = Math.max(1, Math.ceil(total / (pageSize || 20)));

  const renderCell = (row, key) => {
    const value = row[key];
    if (value === null || value === undefined || value === '') return <span className="muted">—</span>;
    if (key === 'archived') return value ? <Badge tone="muted">Lưu trữ</Badge> : '—';
    if (key === 'pinned') return value ? <Badge tone="violet">Ghim</Badge> : '—';
    if (key === 'status' || key === 'level' || key === 'kind' || key === 'role' || key === 'privacy') {
      return <Badge tone={TONES[value] || 'muted'}>{labelFor(value)}</Badge>;
    }
    if (key.endsWith('_at') || key === 'created_at') return <span className="mono tiny">{fmtDateTime(value)}</span>;
    if (typeof value === 'object') return <span className="mono tiny">{JSON.stringify(value)}</span>;
    return String(value);
  };

  return (
    <div className="stack">
      <Panel
        kicker={collection.label.toUpperCase()}
        title={`${collection.label} · ${total} bản ghi`}
        actions={
          <div className="row-wrap">
            <button type="button" className="btn btn-sm btn-ghost" onClick={load}>
              <RefreshCw size={14} /> Tải lại
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={openCreate}>
              <Plus size={14} /> Tạo {collection.singular.toLowerCase()}
            </button>
          </div>
        }
      >
        <div className="filter-bar" style={{ marginBottom: 14 }}>
          <Field label="Tìm kiếm" className="search-field">
            <div className="search-box">
              <Search size={15} />
              <input className="input" value={q} onChange={(event) => { setPage(1); setQ(event.target.value); }} placeholder="Mã, tên, email…" />
            </div>
          </Field>
          {hasStatus && (
            <Field label="Trạng thái">
              <select className="select" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
                <option value="">Tất cả</option>
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </Field>
          )}
        </div>

        {!rows ? (
          <Loader />
        ) : rows.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {collection.list.map((key) => (
                    <th key={key}>{key.replace(/_/g, ' ')}</th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} style={{ cursor: 'pointer' }} onClick={() => openEdit(row)}>
                    {collection.list.map((key) => (
                      <td key={key}>{renderCell(row, key)}</td>
                    ))}
                    <td className="tiny" style={{ color: 'var(--cyan)', whiteSpace: 'nowrap' }}>MỞ →</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Chưa có dữ liệu" desc="Tạo bản ghi đầu tiên hoặc đổi bộ lọc." />
        )}

        <div className="between" style={{ marginTop: 14 }}>
          <span className="small muted">Trang {page}/{pages} · {total} bản ghi</span>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-sm btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Trước</button>
            <button type="button" className="btn btn-sm btn-ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Sau →</button>
          </div>
        </div>
      </Panel>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        kicker={editing ? `#${editing.id}` : 'TẠO MỚI'}
        title={editing ? `${collection.singular}: ${editing.code || editing.name || editing.title || editing.id}` : `Tạo ${collection.singular.toLowerCase()}`}
        wide
        footer={
          <>
            {editing && collection.key === 'characters' && (
              <>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => review('changes')} disabled={busy}>
                  Yêu cầu chỉnh sửa
                </button>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => review('approved')} disabled={busy}>
                  Duyệt hồ sơ
                </button>
              </>
            )}
            {editing && collection.key === 'teams' && (
              <>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => review('disbanded')} disabled={busy}>
                  Giải thể
                </button>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => review('active')} disabled={busy}>
                  Duyệt hoạt động
                </button>
              </>
            )}
            {editing && collection.key === 'achievements' && (
              <button type="button" className="btn btn-sm btn-danger" onClick={remove} disabled={busy}>Xóa</button>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Đóng</button>
            <button type="submit" form="collection-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'ĐANG LƯU…' : 'LƯU'}
            </button>
          </>
        }
      >
        <form id="collection-form" onSubmit={save} className="stack-sm">
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="form-grid">
            {collection.fields.map((field) => {
              const value = form[field.name];
              const wide = ['textarea', 'image', 'links'].includes(field.type);
              const control = (() => {
                switch (field.type) {
                  case 'textarea':
                    return <textarea className="textarea" rows={4} value={value ?? ''} onChange={(event) => setForm({ ...form, [field.name]: event.target.value })} />;
                  case 'number':
                    return (
                      <input
                        className="input"
                        type="number"
                        min={field.min ?? undefined}
                        max={field.max ?? undefined}
                        value={value ?? ''}
                        onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                      />
                    );
                  case 'checkbox':
                    return (
                      <label className="checkbox">
                        <input type="checkbox" checked={!!value} onChange={(event) => setForm({ ...form, [field.name]: event.target.checked })} />
                        {field.label}
                      </label>
                    );
                  case 'select':
                    return (
                      <select className="select" value={value ?? ''} onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}>
                        {field.options?.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    );
                  case 'user':
                  case 'team':
                  case 'character':
                    return (
                      <select className="select" value={value ?? ''} onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}>
                        <option value="">— Chưa chọn —</option>
                        {field.options?.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.code} — {option.name || option.display_name}
                          </option>
                        ))}
                      </select>
                    );
                  case 'image':
                    return <ImageField label="" value={value ?? ''} onChange={(url) => setForm({ ...form, [field.name]: url })} />;
                  case 'links':
                    return (
                      <textarea
                        className="textarea"
                        rows={3}
                        value={value ?? ''}
                        onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                        placeholder={'Nhãn | https://…\nBài mở đầu | https://…'}
                      />
                    );
                  case 'datetime':
                    return (
                      <input
                        className="input"
                        type="datetime-local"
                        value={value ?? ''}
                        onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                      />
                    );
                  case 'password':
                    return (
                      <input
                        className="input"
                        type="password"
                        autoComplete="new-password"
                        value={value ?? ''}
                        onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                        placeholder="Tối thiểu 8 ký tự"
                      />
                    );
                  case 'url':
                    return <input className="input" type="url" value={value ?? ''} onChange={(event) => setForm({ ...form, [field.name]: event.target.value })} />;
                  default:
                    return <input className="input" value={value ?? ''} onChange={(event) => setForm({ ...form, [field.name]: event.target.value })} />;
                }
              })();
              if (field.type === 'image') {
                return (
                  <div key={field.name} className="full">
                    <div className="field-label" style={{ marginBottom: 6 }}>{field.label}</div>
                    {control}
                  </div>
                );
              }
              return (
                <Field key={field.name} label={field.type === 'checkbox' ? '' : field.label} className={wide ? 'full' : ''}>
                  {control}
                </Field>
              );
            })}
          </div>

          {(collection.key === 'characters' || collection.key === 'teams') && (
            <Field label="Ghi chú duyệt" hint="Ghi chú được gửi cho người chơi khi duyệt hoặc yêu cầu chỉnh sửa.">
              <textarea className="textarea" rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
          )}

          {collection.key === 'users' && (
            <Alert tone="warn">
              Đổi vai trò hoặc khóa tài khoản sẽ có hiệu lực ngay. Mật khẩu mới (nếu nhập) sẽ đăng xuất mọi phiên của người dùng.
            </Alert>
          )}
          {collection.key === 'announcements' && (
            <Alert>Thông báo được hiển thị ở trang chủ. Bật "Gửi thông báo đến toàn bộ thành viên" để gửi vào hộp thư.</Alert>
          )}
          {collection.key === 'films' && (
            <Alert tone="warn">
              Quy tắc ẩn chỉ quản trị thấy. Mức thưởng Ending phải được thiết lập trước khi mở đăng ký.
            </Alert>
          )}
        </form>
      </Modal>
    </div>
  );
}
