import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Shield } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { TeamCard } from '../components/cards.jsx';
import { Alert, Empty, Field, Loader, Modal, SectionHead, useToast } from '../components/ui.jsx';

export default function Teams() {
  const { user } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [filters, setFilters] = useState({ q: '', kind: '' });
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [characters, setCharacters] = useState([]);
  const [form, setForm] = useState({ name: '', purpose: '', kind: 'standard', captain_character_id: '', founded_at: '' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = () => {
    setRows(null);
    api
      .get('/teams', filters)
      .then((data) => setRows(data.rows))
      .catch((err) => setError(err.message));
  };

  useEffect(load, [filters]);

  useEffect(() => {
    if (!user || !open) return;
    api
      .get('/me/characters')
      .then((payload) => {
        const free = payload.rows.filter((item) => item.status === 'approved' && !item.team_id);
        setCharacters(free);
        if (free[0]) setForm((current) => ({ ...current, captain_character_id: String(free[0].id) }));
      })
      .catch(() => setCharacters([]));
  }, [user, open]);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      await api.post('/teams', {
        ...form,
        captain_character_id: Number(form.captain_character_id),
      });
      toast.success('Đã gửi hồ sơ đoàn đội. Vui lòng chờ duyệt.');
      setOpen(false);
      setForm({ name: '', purpose: '', kind: 'standard', captain_character_id: '', founded_at: '' });
      load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <SectionHead
        kicker="HỒ SƠ TỔ CHỨC"
        title="Đoàn đội"
        desc="Phân biệt rõ đoàn đội thông thường và tổ chức chính thức được RETAKE công nhận. Đoàn đội giải thể vẫn lưu hồ sơ."
        actions={
          <div className="row-wrap">
            <Field label="Tìm kiếm" className="search-field">
              <div className="search-box">
                <Search size={15} />
                <input
                  className="input"
                  value={filters.q}
                  onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
                  placeholder="Tên đoàn đội, mã…"
                />
              </div>
            </Field>
            <Field label="Phân loại">
              <select
                className="select"
                value={filters.kind}
                onChange={(event) => setFilters((current) => ({ ...current, kind: event.target.value }))}
              >
                <option value="">Tất cả</option>
                <option value="official">Tổ chức chính thức</option>
                <option value="standard">Đoàn đội thông thường</option>
              </select>
            </Field>
            {user && (
              <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
                <Plus size={15} /> Tạo đoàn đội
              </button>
            )}
          </div>
        }
      />

      {error && <div className="alert alert--danger">{error}</div>}
      {!rows ? (
        <Loader />
      ) : rows.length ? (
        <div className="grid-3">
          {rows.map((team) => (
            <TeamCard key={team.id} team={team} />
          ))}
        </div>
      ) : (
        <Empty title="Chưa có đoàn đội" desc="Đoàn đội mới sẽ xuất hiện sau khi được duyệt." icon={<Shield />} />
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        kicker="ĐĂNG KÝ TỔ CHỨC"
        title="Tạo đoàn đội mới"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Hủy</button>
            <button type="submit" form="team-form" className="btn btn-primary" disabled={busy}>
              {busy ? 'ĐANG GỬI…' : 'GỬI HỒ SƠ'}
            </button>
          </>
        }
      >
        <form id="team-form" onSubmit={submit} className="stack-sm">
          {formError && <Alert tone="danger">{formError}</Alert>}
          <Field label="Tên đoàn đội">
            <input
              className="input"
              required
              maxLength={80}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>
          <div className="form-grid">
            <Field label="Phân loại">
              <select className="select" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}>
                <option value="standard">Đoàn đội thông thường</option>
                <option value="official">Đề nghị công nhận chính thức</option>
              </select>
            </Field>
            <Field label="Ngày thành lập">
              <input
                className="input"
                type="date"
                value={form.founded_at}
                onChange={(event) => setForm({ ...form, founded_at: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Đội trưởng" hint="Chỉ hiển thị hồ sơ đã duyệt và chưa thuộc đoàn đội nào.">
            <select
              className="select"
              required
              value={form.captain_character_id}
              onChange={(event) => setForm({ ...form, captain_character_id: event.target.value })}
            >
              <option value="">Chọn hồ sơ</option>
              {characters.map((item) => (
                <option key={item.id} value={item.id}>{item.code} — {item.name}</option>
              ))}
            </select>
          </Field>
          {characters.length === 0 && (
            <Alert tone="warn">
              Bạn cần có hồ sơ OC đã duyệt và chưa thuộc đoàn đội. <Link to="/account/character/new">Tạo hồ sơ</Link>
            </Alert>
          )}
          <Field label="Mục đích hoạt động">
            <textarea
              className="textarea"
              value={form.purpose}
              onChange={(event) => setForm({ ...form, purpose: event.target.value })}
              placeholder="Đoàn đội của bạn hoạt động vì điều gì?"
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
