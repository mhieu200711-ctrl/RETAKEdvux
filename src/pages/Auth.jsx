import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Alert, Field, Panel, useToast } from '../components/ui.jsx';

function AuthShell({ kicker, title, desc, children, footer }) {
  return (
    <div className="split" style={{ maxWidth: 1040, margin: '20px auto', alignItems: 'stretch' }}>
      <section className="panel tech-corners" style={{ padding: 0, overflow: 'hidden', minHeight: 420, display: 'flex' }}>
        <div
          style={{
            position: 'relative',
            padding: 'clamp(26px, 4vw, 42px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 26,
            width: '100%',
            backgroundImage:
              'linear-gradient(160deg, rgba(6,12,22,.92), rgba(6,12,22,.75)), url(https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1200&q=70)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <div>
            <div className="eyebrow">GHA · RETAKE NETWORK</div>
            <h2 className="display" style={{ marginTop: 14, fontSize: 'clamp(1.9rem, 4vw, 2.6rem)' }}>
              TRUY CẬP<br />TRUNG TÂM ĐIỀU HÀNH
            </h2>
            <p className="small dim" style={{ marginTop: 14, maxWidth: '34ch' }}>
              Hệ thống quản lý diễn viên, phim dị biến, nhiệm vụ và dữ liệu của thế giới RETAKE.
              Mọi phiên truy cập đều được ghi nhận.
            </p>
          </div>
          <div className="stack-sm">
            <div className="row small dim"><ShieldCheck size={15} /> Phân quyền máy chủ theo vai trò</div>
            <div className="row small dim"><Lock size={15} /> Mật khẩu mã hóa, phiên đăng nhập riêng</div>
            <div className="row small dim"><KeyRound size={15} /> Mã định danh GHA cố định cho mỗi tài khoản</div>
          </div>
        </div>
      </section>

      <Panel kicker={kicker} title={title} className="tech-corners">
        {desc && <p className="small dim" style={{ marginBottom: 16 }}>{desc}</p>}
        {children}
        {footer && <div className="divider" style={{ margin: '18px 0 14px' }} />}
        {footer}
      </Panel>
    </div>
  );
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form.email, form.password);
      toast.success('Đăng nhập thành công.');
      navigate(location.state?.from || '/account', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      kicker="XÁC THỰC PHIÊN"
      title="Đăng nhập"
      desc="Sử dụng email và mật khẩu đã đăng ký với ban quản trị GHA."
      footer={
        <div className="stack-sm">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <Link to="/forgot" className="small">Quên mật khẩu?</Link>
            <Link to="/register" className="small">Chưa có tài khoản? Đăng ký</Link>
          </div>
          <p className="tiny muted">
            Tài khoản mẫu: <span className="mono">admin@gha.retake</span> / <span className="mono">GhaAdmin!2025</span>
          </p>
        </div>
      }
    >
      <form onSubmit={submit} className="stack-sm">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Email">
          <input
            className="input"
            type="email"
            name="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            placeholder="ten@gha.retake"
          />
        </Field>
        <Field label="Mật khẩu">
          <input
            className="input"
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            placeholder="••••••••"
          />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy} type="submit">
          {busy ? 'ĐANG XÁC THỰC…' : 'ĐĂNG NHẬP'} <ArrowRight size={15} />
        </button>
      </form>
    </AuthShell>
  );
}

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ display_name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Mật khẩu nhập lại không khớp.');
      return;
    }
    setBusy(true);
    try {
      await register({ display_name: form.display_name, email: form.email, password: form.password });
      toast.success('Tài khoản đã được khởi tạo. Hãy tạo hồ sơ diễn viên.');
      navigate('/account/character/new', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      kicker="KHỞI TẠO TÀI KHOẢN"
      title="Đăng ký diễn viên"
      desc="Mỗi tài khoản nhận một mã định danh GHA cố định. Hồ sơ OC được duyệt trước khi tham gia hoạt động."
      footer={<p className="small dim">Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>}
    >
      <form onSubmit={submit} className="stack-sm">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Tên hiển thị">
          <input
            className="input"
            name="display_name"
            required
            maxLength={80}
            value={form.display_name}
            onChange={(event) => setForm({ ...form, display_name: event.target.value })}
            placeholder="Tên bạn dùng trong GHA"
          />
        </Field>
        <Field label="Email">
          <input
            className="input"
            type="email"
            name="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            placeholder="ten@gha.retake"
          />
        </Field>
        <div className="form-grid">
          <Field label="Mật khẩu" hint="Tối thiểu 8 ký tự.">
            <input
              className="input"
              type="password"
              name="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
          </Field>
          <Field label="Nhập lại mật khẩu">
            <input
              className="input"
              type="password"
              name="confirm"
              required
              minLength={8}
              autoComplete="new-password"
              value={form.confirm}
              onChange={(event) => setForm({ ...form, confirm: event.target.value })}
            />
          </Field>
        </div>
        <button className="btn btn-primary btn-block" disabled={busy} type="submit">
          {busy ? 'ĐANG KHỞI TẠO…' : 'TẠO TÀI KHOẢN'} <ArrowRight size={15} />
        </button>
      </form>
    </AuthShell>
  );
}

export function Forgot() {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setResult(await api.post('/auth/forgot', { email }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      kicker="KHÔI PHỤC TRUY CẬP"
      title="Quên mật khẩu"
      desc="Nhập email đã đăng ký. Ban quản trị sẽ nhận được yêu cầu khôi phục."
      footer={<Link to="/login" className="small">← Về trang đăng nhập</Link>}
    >
      <form onSubmit={submit} className="stack-sm">
        {error && <Alert tone="danger">{error}</Alert>}
        {result ? (
          <div className="stack-sm">
            <Alert tone="ok">{result.message}</Alert>
            {result.reset_path && (
              <Alert tone="warn">
                Môi trường hiện tại chưa cấu hình email. Dùng liên kết đặt lại mật khẩu:{' '}
                <Link to={result.reset_path}>Mở trang đặt lại mật khẩu</Link>
              </Alert>
            )}
          </div>
        ) : (
          <>
            <Field label="Email">
              <div className="search-box">
                <Mail size={15} />
                <input
                  className="input"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="ten@gha.retake"
                />
              </div>
            </Field>
            <button className="btn btn-primary btn-block" disabled={busy} type="submit">
              {busy ? 'ĐANG GỬI…' : 'GỬI YÊU CẦU'}
            </button>
          </>
        )}
      </form>
    </AuthShell>
  );
}

export function Reset() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ token: params.get('token') || '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Mật khẩu nhập lại không khớp.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/auth/reset', { token: form.token, password: form.password });
      toast.success('Đã đặt lại mật khẩu. Hãy đăng nhập lại.');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      kicker="ĐẶT LẠI MẬT KHẨU"
      title="Mật khẩu mới"
      desc="Liên kết khôi phục chỉ dùng được một lần và hết hạn sau 1 giờ."
      footer={<Link to="/login" className="small">← Về trang đăng nhập</Link>}
    >
      <form onSubmit={submit} className="stack-sm">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Mã khôi phục">
          <input
            className="input"
            required
            value={form.token}
            onChange={(event) => setForm({ ...form, token: event.target.value })}
            placeholder="Dán mã trong liên kết khôi phục"
          />
        </Field>
        <Field label="Mật khẩu mới" hint="Tối thiểu 8 ký tự.">
          <input
            className="input"
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
        </Field>
        <Field label="Nhập lại mật khẩu mới">
          <input
            className="input"
            type="password"
            required
            minLength={8}
            value={form.confirm}
            onChange={(event) => setForm({ ...form, confirm: event.target.value })}
          />
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy} type="submit">
          {busy ? 'ĐANG CẬP NHẬT…' : 'ĐẶT LẠI MẬT KHẨU'}
        </button>
      </form>
    </AuthShell>
  );
}

export function AccountRequiredNote() {
  return (
    <Alert tone="warn">
      <User size={14} style={{ display: 'inline', marginRight: 6 }} />
      Bạn cần đăng nhập để sử dụng chức năng này.
    </Alert>
  );
}
