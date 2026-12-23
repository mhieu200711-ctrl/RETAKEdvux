import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CreditCard,
  KeyRound,
  LifeBuoy,
  Lock,
  LogOut,
  Mail,
  Plus,
  ShieldCheck,
  Sparkles,
  UserCircle,
  Users,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import ImageField from '../components/ImageField.jsx';
import {
  Alert,
  Avatar,
  Badge,
  BarChart,
  DataList,
  Empty,
  Field,
  Loader,
  Meter,
  Modal,
  Panel,
  SectionHead,
  StatusBadge,
  Tabs,
  useToast,
} from '../components/ui.jsx';
import {
  CHARACTER_STATUS,
  ROLE_LABEL,
  TICKET_CATEGORY,
  TICKET_STATUS,
  fmtDate,
  fmtDateTime,
  fmtNum,
} from '../lib/format.js';

const TABS = [
  { key: 'overview', label: 'Tổng quan', icon: UserCircle },
  { key: 'character', label: 'Hồ sơ OC', icon: Users },
  { key: 'rt', label: 'Ví RT', icon: CreditCard },
  { key: 'security', label: 'Bảo mật', icon: Lock },
  { key: 'support', label: 'Hỗ trợ', icon: LifeBuoy },
];

function ProfileTab() {
  const { user, adopt, refresh } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    display_name: user.display_name || '',
    bio: user.bio || '',
    fb_url: user.fb_url || '',
    social_url: user.social_url || '',
    avatar_url: user.avatar_url || '',
    cover_url: user.cover_url || '',
    privacy: user.privacy || 'members',
  });
  const [busy, setBusy] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api.patch('/auth/me', form);
      adopt(data);
      toast.success('Đã lưu thông tin cá nhân.');
      await refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="split">
      <Panel kicker="THÔNG TIN CÁ NHÂN" title="Hồ sơ tài khoản">
        <form onSubmit={save} className="stack-sm">
          <div className="form-grid">
            <Field label="Tên hiển thị">
              <input className="input" required value={form.display_name} onChange={(event) => setForm({ ...form, display_name: event.target.value })} />
            </Field>
            <Field label="Phạm vi hồ sơ">
              <select className="select" value={form.privacy} onChange={(event) => setForm({ ...form, privacy: event.target.value })}>
                <option value="public">Công khai</option>
                <option value="members">Chỉ thành viên</option>
                <option value="private">Riêng tư</option>
              </select>
            </Field>
          </div>
          <Field label="Giới thiệu">
            <textarea className="textarea" rows={4} value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} />
          </Field>
          <div className="form-grid">
            <Field label="Facebook">
              <input className="input" value={form.fb_url} onChange={(event) => setForm({ ...form, fb_url: event.target.value })} placeholder="https://facebook.com/…" />
            </Field>
            <Field label="Mạng xã hội khác">
              <input className="input" value={form.social_url} onChange={(event) => setForm({ ...form, social_url: event.target.value })} />
            </Field>
          </div>
          <ImageField label="Ảnh đại diện" value={form.avatar_url} onChange={(url) => setForm({ ...form, avatar_url: url })} />
          <ImageField label="Ảnh bìa" value={form.cover_url} onChange={(url) => setForm({ ...form, cover_url: url })} />
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? 'ĐANG LƯU…' : 'LƯU THAY ĐỔI'}
          </button>
        </form>
      </Panel>

      <aside className="side-stack">
        <Panel kicker="ĐỊNH DANH" title="Tài khoản hệ thống">
          <div className="row" style={{ gap: 14, marginBottom: 14 }}>
            <Avatar src={user.avatar_url} name={user.display_name} size="lg" />
            <div>
              <div className="mono tiny muted">{user.code}</div>
              <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{user.display_name}</div>
              <Badge tone={user.role === 'player' ? 'muted' : 'violet'}>{ROLE_LABEL[user.role] || user.role}</Badge>
            </div>
          </div>
          <DataList
            items={[
              { label: 'Email', value: user.email },
              { label: 'Trạng thái', value: user.status === 'active' ? 'Hoạt động' : 'Đã khóa' },
              { label: 'Tham gia', value: fmtDate(user.created_at) },
              { label: 'Đăng nhập gần nhất', value: user.last_login_at ? fmtDateTime(user.last_login_at) : '—' },
            ]}
          />
          <div className="divider" style={{ margin: '14px 0' }} />
          <div className="between">
            <span className="small dim">Số dư RT</span>
            <span className="mono" style={{ color: 'var(--cyan)' }}>{fmtNum(user.rt_balance)} RT</span>
          </div>
        </Panel>
        <Panel kicker="BẢO VỆ DỮ LIỆU" title="Quyền riêng tư">
          <p className="tiny dim">
            Email, thông tin đăng nhập và nhật ký quản trị luôn được bảo vệ ở phía máy chủ, không phụ thuộc vào phạm vi
            hiển thị hồ sơ bạn chọn.
          </p>
        </Panel>
      </aside>
    </div>
  );
}

function CharactersTab() {
  const { refresh } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      api
        .get('/me/characters')
        .then(setData)
        .catch((err) => toast.error(err.message)),
    [toast]
  );

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openEdit = (character) => {
    setEditing(character);
    setForm({
      name: character.name,
      age: character.age ?? '',
      gender: character.gender ?? '',
      birthday: character.birthday ?? '',
      bio: character.bio ?? '',
      avatar_url: character.avatar_url ?? '',
      cover_url: character.cover_url ?? '',
      fb_url: character.fb_url ?? '',
      privacy: character.privacy,
    });
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.patch(`/characters/${editing.id}`, form);
      toast.success('Đã lưu hồ sơ. Thay đổi quan trọng sẽ cần duyệt lại.');
      setEditing(null);
      await load();
      refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <Loader />;

  return (
    <div className="stack">
      <div className="between">
        <div>
          <div className="eyebrow" style={{ marginBottom: 4 }}>HỒ SƠ NHÂN VẬT</div>
          <h3 className="section-title" style={{ fontSize: '1.3rem' }}>{data.rows.length}/{data.slots} hồ sơ</h3>
        </div>
        {data.rows.length < data.slots && (
          <Link to="/account/character/new" className="btn btn-primary">
            <Plus size={15} /> Tạo hồ sơ OC
          </Link>
        )}
      </div>

      {data.rows.length ? (
        <div className="grid-2">
          {data.rows.map((character) => (
            <Panel key={character.id} kicker={character.code} title={character.name}>
              <div className="row" style={{ gap: 14, marginBottom: 12 }}>
                <Avatar src={character.avatar_url} name={character.name} />
                <div style={{ flex: 1 }}>
                  <StatusBadge map={CHARACTER_STATUS} value={character.status} />
                  <div className="tiny dim" style={{ marginTop: 4 }}>
                    {character.film_count} phim · {character.mission_count} nhiệm vụ · {character.team_name || 'Chưa có đoàn đội'}
                  </div>
                </div>
              </div>
              {character.review_note && <Alert tone="warn">Ghi chú duyệt: {character.review_note}</Alert>}
              <div className="stack-sm" style={{ marginTop: 12 }}>
                <Meter label="Thể chất" value={character.phy} max={100} />
                <Meter label="Trí tuệ" value={character.intel} max={100} tone="violet" />
                <Meter label="May mắn" value={character.luck} max={100} tone="warn" />
              </div>
              <div className="row-wrap" style={{ marginTop: 14 }}>
                <Link to={`/characters/${character.code}`} className="btn btn-sm btn-ghost">Xem hồ sơ</Link>
                <button type="button" className="btn btn-sm" onClick={() => openEdit(character)}>Chỉnh sửa</button>
              </div>
            </Panel>
          ))}
        </div>
      ) : (
        <Empty
          title="Bạn chưa có hồ sơ OC"
          desc="Tạo hồ sơ nhân vật để tham gia phim, nhiệm vụ và sự kiện."
          icon={<Users />}
          action={<Link to="/account/character/new" className="btn btn-primary">Tạo hồ sơ đầu tiên</Link>}
        />
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        kicker={editing?.code}
        title="Chỉnh sửa hồ sơ OC"
        wide
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Hủy</button>
            <button type="submit" form="edit-character" className="btn btn-primary" disabled={busy}>
              {busy ? 'ĐANG LƯU…' : 'LƯU HỒ SƠ'}
            </button>
          </>
        }
      >
        {form && (
          <form id="edit-character" onSubmit={save} className="stack-sm">
            <Alert tone="warn">Thay đổi tên, tiểu sử hoặc ảnh sẽ đưa hồ sơ về trạng thái chờ duyệt.</Alert>
            <div className="form-grid">
              <Field label="Tên nhân vật">
                <input className="input" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
              </Field>
              <Field label="Tuổi">
                <input className="input" type="number" value={form.age} onChange={(event) => setForm({ ...form, age: event.target.value })} />
              </Field>
              <Field label="Giới tính">
                <input className="input" value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })} />
              </Field>
              <Field label="Ngày sinh">
                <input className="input" type="date" value={form.birthday} onChange={(event) => setForm({ ...form, birthday: event.target.value })} />
              </Field>
            </div>
            <Field label="Tiểu sử">
              <textarea className="textarea" rows={6} value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} />
            </Field>
            <div className="form-grid">
              <Field label="Facebook">
                <input className="input" value={form.fb_url} onChange={(event) => setForm({ ...form, fb_url: event.target.value })} />
              </Field>
              <Field label="Phạm vi">
                <select className="select" value={form.privacy} onChange={(event) => setForm({ ...form, privacy: event.target.value })}>
                  <option value="public">Công khai</option>
                  <option value="members">Chỉ thành viên</option>
                  <option value="private">Riêng tư</option>
                </select>
              </Field>
            </div>
            <ImageField label="Ảnh đại diện" value={form.avatar_url} onChange={(url) => setForm({ ...form, avatar_url: url })} />
            <ImageField label="Ảnh bìa" value={form.cover_url} onChange={(url) => setForm({ ...form, cover_url: url })} />
            <div className="tiny muted">Chỉ số do quản trị điều chỉnh. Bạn không thể tự thay đổi.</div>
          </form>
        )}
      </Modal>
    </div>
  );
}

function RtTab() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/me/rt')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loader label="ĐANG TẢI SỔ GIAO DỊCH" />;

  return (
    <div className="stack">
      <div className="grid-3">
        <div className="stat">
          <div className="stat-label">Số dư hiện tại</div>
          <div className="stat-value">{fmtNum(data.balance)}</div>
          <div className="stat-hint">RT khả dụng</div>
        </div>
        <div className="stat">
          <div className="stat-label">Tổng nhận</div>
          <div className="stat-value" style={{ color: 'var(--ok)' }}>+{fmtNum(data.totals.received)}</div>
          <div className="stat-hint">Từ roleplay, nhiệm vụ, phim</div>
        </div>
        <div className="stat">
          <div className="stat-label">Tổng chi</div>
          <div className="stat-value" style={{ color: 'var(--danger)' }}>-{fmtNum(data.totals.spent)}</div>
          <div className="stat-hint">{data.totals.entries} giao dịch</div>
        </div>
      </div>

      <Panel kicker="BIẾN ĐỘNG" title="Dòng tiền 6 tháng gần nhất">
        {data.monthly.length ? (
          <BarChart data={data.monthly.map((row) => ({ label: row.month.slice(5), value: row.net }))} />
        ) : (
          <Empty title="Chưa có giao dịch" />
        )}
      </Panel>

      <Panel kicker="SỔ GIAO DỊCH" title="Lịch sử RT" flush>
        {data.transactions.length ? (
          <div className="table-wrap" style={{ border: 0 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Lý do</th>
                  <th>Nhân vật</th>
                  <th>Người xác nhận</th>
                  <th className="num">RT</th>
                </tr>
              </thead>
              <tbody>
                {data.transactions.map((row) => (
                  <tr key={row.id}>
                    <td className="mono tiny">{fmtDateTime(row.created_at)}</td>
                    <td><strong>{row.reason}</strong><div className="tiny muted">{row.kind}</div></td>
                    <td className="tiny">{row.character_name || '—'}</td>
                    <td className="tiny">{row.actor_name || 'Hệ thống'}</td>
                    <td className="num" style={{ color: row.amount > 0 ? 'var(--ok)' : 'var(--danger)' }}>
                      {row.amount > 0 ? '+' : ''}{fmtNum(row.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="panel-body"><Empty title="Chưa có giao dịch RT" /></div>
        )}
      </Panel>

      <Alert>
        Tỷ lệ quy đổi roleplay giữ nguyên 1 chữ = 1 RT. Bài viết phải có nội dung IC thực tế, không tính OOC, spam
        hoặc ký tự lặp. Ban điều hành nhập số RT được duyệt thủ công.
      </Alert>
    </div>
  );
}

function SecurityTab() {
  const toast = useToast();
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [email, setEmail] = useState({ password: '', email: '' });
  const [busy, setBusy] = useState('');

  const changePassword = async (event) => {
    event.preventDefault();
    if (pw.new_password !== pw.confirm) {
      toast.error('Mật khẩu nhập lại không khớp.');
      return;
    }
    setBusy('pw');
    try {
      await api.post('/auth/change-password', { current_password: pw.current_password, new_password: pw.new_password });
      toast.success('Đã đổi mật khẩu và đăng xuất các thiết bị khác.');
      setPw({ current_password: '', new_password: '', confirm: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  const changeEmail = async (event) => {
    event.preventDefault();
    setBusy('email');
    try {
      await api.post('/auth/change-email', email);
      toast.success('Đã cập nhật email.');
      setEmail({ password: '', email: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  const logoutAll = async () => {
    setBusy('all');
    try {
      const result = await api.post('/auth/logout-all');
      toast.success(result.message || 'Đã đăng xuất các thiết bị khác.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="grid-2">
      <Panel kicker="MẬT KHẨU" title="Đổi mật khẩu">
        <form onSubmit={changePassword} className="stack-sm">
          <Field label="Mật khẩu hiện tại">
            <input className="input" type="password" required value={pw.current_password} onChange={(event) => setPw({ ...pw, current_password: event.target.value })} />
          </Field>
          <Field label="Mật khẩu mới" hint="Tối thiểu 8 ký tự.">
            <input className="input" type="password" required minLength={8} value={pw.new_password} onChange={(event) => setPw({ ...pw, new_password: event.target.value })} />
          </Field>
          <Field label="Nhập lại mật khẩu mới">
            <input className="input" type="password" required minLength={8} value={pw.confirm} onChange={(event) => setPw({ ...pw, confirm: event.target.value })} />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={busy === 'pw'}>
            <KeyRound size={14} /> {busy === 'pw' ? 'ĐANG CẬP NHẬT…' : 'ĐỔI MẬT KHẨU'}
          </button>
        </form>
      </Panel>

      <div className="stack">
        <Panel kicker="EMAIL" title="Đổi email">
          <form onSubmit={changeEmail} className="stack-sm">
            <Field label="Email mới">
              <input className="input" type="email" required value={email.email} onChange={(event) => setEmail({ ...email, email: event.target.value })} />
            </Field>
            <Field label="Mật khẩu xác nhận">
              <input className="input" type="password" required value={email.password} onChange={(event) => setEmail({ ...email, password: event.target.value })} />
            </Field>
            <button className="btn" type="submit" disabled={busy === 'email'}>
              <Mail size={14} /> {busy === 'email' ? 'ĐANG CẬP NHẬT…' : 'CẬP NHẬT EMAIL'}
            </button>
          </form>
        </Panel>

        <Panel kicker="PHIÊN ĐĂNG NHẬP" title="Thiết bị">
          <p className="small dim" style={{ marginBottom: 12 }}>
            Đăng xuất khỏi mọi thiết bị khác, giữ lại phiên hiện tại.
          </p>
          <button className="btn btn-danger" type="button" onClick={logoutAll} disabled={busy === 'all'}>
            <LogOut size={14} /> ĐĂNG XUẤT CÁC THIẾT BỊ KHÁC
          </button>
        </Panel>
      </div>
    </div>
  );
}

function SupportTab() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ category: 'other', subject: '', body: '' });
  const [reply, setReply] = useState({});
  const [busy, setBusy] = useState(false);

  const load = () =>
    api
      .get('/me/support')
      .then(setData)
      .catch((err) => toast.error(err.message));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const create = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post('/me/support', form);
      toast.success('Đã gửi yêu cầu hỗ trợ.');
      setForm({ category: 'other', subject: '', body: '' });
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async (ticketId) => {
    try {
      await api.post(`/me/support/${ticketId}/reply`, { body: reply[ticketId] });
      toast.success('Đã gửi phản hồi.');
      setReply((current) => ({ ...current, [ticketId]: '' }));
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!data) return <Loader />;

  return (
    <div className="split">
      <Panel kicker="YÊU CẦU CỦA BẠN" title="Trung tâm hỗ trợ">
        {data.tickets.length ? (
          <div className="stack">
            {data.tickets.map((ticket) => {
              const replies = data.replies.filter((item) => item.ticket_id === ticket.id);
              return (
                <div key={ticket.id} className="notice">
                  <div className="between">
                    <div className="row-wrap" style={{ gap: 8 }}>
                      <span className="mono tiny muted">{ticket.code}</span>
                      <Badge tone="muted">{TICKET_CATEGORY[ticket.category] || ticket.category}</Badge>
                      <StatusBadge map={TICKET_STATUS} value={ticket.status} />
                    </div>
                    <span className="mono tiny muted">{fmtDateTime(ticket.created_at)}</span>
                  </div>
                  <div className="notice-title" style={{ marginTop: 6 }}>{ticket.subject}</div>
                  <div className="notice-body">{ticket.body}</div>
                  {replies.length > 0 && (
                    <div className="stack-sm" style={{ marginTop: 10, paddingLeft: 12, borderLeft: '1px solid var(--line)' }}>
                      {replies.map((item) => (
                        <div key={item.id}>
                          <div className="tiny" style={{ color: 'var(--cyan)' }}>{item.author_name || 'Hệ thống'} · {fmtDateTime(item.created_at)}</div>
                          <div className="small dim">{item.body}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {ticket.status !== 'closed' && (
                    <div className="row" style={{ marginTop: 10, gap: 8 }}>
                      <input
                        className="input"
                        placeholder="Phản hồi thêm…"
                        value={reply[ticket.id] || ''}
                        onChange={(event) => setReply((current) => ({ ...current, [ticket.id]: event.target.value }))}
                      />
                      <button type="button" className="btn btn-sm" disabled={!reply[ticket.id]} onClick={() => sendReply(ticket.id)}>
                        Gửi
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <Empty title="Chưa có yêu cầu nào" desc="Gửi yêu cầu đầu tiên cho ban quản trị." icon={<LifeBuoy />} />
        )}
      </Panel>

      <Panel kicker="GỬI YÊU CẦU" title="Tạo yêu cầu hỗ trợ">
        <form onSubmit={create} className="stack-sm">
          <Field label="Loại yêu cầu">
            <select className="select" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
              {Object.entries(TICKET_CATEGORY).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </Field>
          <Field label="Tiêu đề">
            <input className="input" required maxLength={160} value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} />
          </Field>
          <Field label="Nội dung">
            <textarea className="textarea" rows={6} required value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? 'ĐANG GỬI…' : 'GỬI YÊU CẦU'}
          </button>
          <p className="tiny muted">
            <ShieldCheck size={12} style={{ display: 'inline', marginRight: 4 }} />
            Mọi yêu cầu đều được lưu vết và phản hồi bởi ban quản trị.
          </p>
        </form>
      </Panel>
    </div>
  );
}

export default function Account() {
  const { tab = 'overview' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const active = TABS.some((item) => item.key === tab) ? tab : 'overview';

  return (
    <div className="stack">
      <SectionHead
        kicker="TÀI KHOẢN"
        title={user?.display_name}
        desc={`${user?.code} · ${ROLE_LABEL[user?.role] || user?.role}`}
        actions={
          <Tabs
            items={TABS.map((item) => ({ key: item.key, label: item.label }))}
            value={active}
            onChange={(key) => navigate(`/account/${key}`)}
          />
        }
      />

      {active === 'overview' && <ProfileTab />}
      {active === 'character' && <CharactersTab />}
      {active === 'rt' && <RtTab />}
      {active === 'security' && <SecurityTab />}
      {active === 'support' && <SupportTab />}

      {active === 'overview' && (
        <Panel kicker="GHI CHÚ" title="Về dữ liệu của bạn">
          <div className="row-wrap small muted">
            <Sparkles size={14} />
            Hồ sơ OC, RT và thành tích được lưu vĩnh viễn ngay cả khi tài khoản bị khóa. Yêu cầu xóa dữ liệu quan trọng
            cần xác nhận của ban quản trị.
          </div>
        </Panel>
      )}
    </div>
  );
}
