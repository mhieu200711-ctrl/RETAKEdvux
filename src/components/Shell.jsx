import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Clapperboard,
  Crosshair,
  Database,
  Hexagon,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LogIn,
  LogOut,
  Menu,
  Music2,
  Pause,
  Play,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  UserCircle,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth, isAdmin } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { cx } from '../lib/format.js';
import { Avatar, useToast } from './ui.jsx';

const NAV = [
  { to: '/', label: 'Trang chủ', icon: Home, end: true },
  { to: '/characters', label: 'Hồ sơ diễn viên', icon: Users },
  { to: '/films', label: 'Phim', icon: Clapperboard },
  { to: '/missions', label: 'Nhiệm vụ', icon: Crosshair },
  { to: '/events', label: 'Sự kiện', icon: Sparkles },
  { to: '/teams', label: 'Đoàn đội', icon: Shield },
  { to: '/codex', label: 'Kho dữ liệu', icon: Database },
  { to: '/leaderboard', label: 'Bảng xếp hạng', icon: Trophy },
  { to: '/notifications', label: 'Thông báo', icon: Bell },
  { to: '/account', label: 'Tài khoản', icon: UserCircle },
];

const pad = (n) => String(n).padStart(2, '0');

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

function MusicDock({ url, label }) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.35);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume]);

  if (!url) return null;

  const toggle = async () => {
    if (!audio.current) return;
    if (playing) {
      audio.current.pause();
      setPlaying(false);
      return;
    }
    try {
      await audio.current.play();
      setPlaying(true);
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="music-dock" title={label || 'Nhạc nền'}>
      <Music2 size={14} />
      <button type="button" onClick={toggle} aria-label={playing ? 'Tạm dừng nhạc nền' : 'Bật nhạc nền'}>
        {playing ? <Pause size={13} /> : <Play size={13} />}
      </button>
      <span style={{ maxWidth: 96, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {label || 'Nhạc nền'}
      </span>
      <Volume2 size={13} />
      <input
        type="range"
        min="0"
        max="1"
        step="0.01"
        value={volume}
        onChange={(event) => setVolume(Number(event.target.value))}
        aria-label="Âm lượng"
      />
      {failed && (
        <a href={url} target="_blank" rel="noreferrer noopener" className="tiny" style={{ color: 'var(--cyan)' }}>
          Mở nguồn
        </a>
      )}
      <audio ref={audio} src={url} preload="none" onError={() => setFailed(true)} />
    </div>
  );
}

export default function Shell() {
  const { user, unread_notifications, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const now = useClock();
  const online = useOnline();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settings, setSettings] = useState({});

  const sessionCode = useMemo(
    () => `RTK-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    []
  );

  useEffect(() => {
    api.get('/settings').then(setSettings).catch(() => setSettings({}));
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  const onLogout = async () => {
    await logout();
    toast.success('Đã đăng xuất khỏi hệ thống.');
    navigate('/');
  };

  const navItems = NAV.map((item) => ({
    ...item,
    badge: item.to === '/notifications' ? unread_notifications : 0,
  }));

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-row">
            <Link to="/" className="brand" aria-label="GHA RETAKE — trang chủ">
              <span className="brand-mark">
                <Hexagon size={22} strokeWidth={1.4} />
              </span>
              <span className="brand-text">
                <span className="brand-name">RETAKE</span>
                <span className="brand-sub">GHA · Operations</span>
              </span>
            </Link>

            <div className="topbar-status">
              <span className="sys-chip sys-chip--optional">
                <span className={cx('dot', !online && 'dot--danger', settings.ops_status && settings.ops_status !== 'ONLINE' && 'dot--warn')} />
                <b>{online ? settings.ops_status || 'ONLINE' : 'OFFLINE'}</b>
              </span>
              <span className="sys-chip sys-chip--optional">
                <b>{`${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`}</b>
              </span>
              <span className="sys-chip sys-chip--optional">
                PHIÊN <b>{sessionCode}</b>
              </span>

              {user ? (
                <div style={{ position: 'relative' }}>
                  <button type="button" className="account-chip" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen}>
                    <Avatar src={user.avatar_url} name={user.display_name} />
                    <span className="account-chip-name">{user.display_name}</span>
                  </button>
                  {menuOpen && (
                    <div className="account-menu" role="menu">
                      <div style={{ padding: '8px 10px 10px' }}>
                        <div className="mono tiny muted">{user.code}</div>
                        <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>{user.display_name}</div>
                      </div>
                      <div className="divider" />
                      <Link to="/account"><UserCircle size={15} /> Tài khoản</Link>
                      <Link to="/account/rt"><Trophy size={15} /> Ví RT</Link>
                      <Link to="/account/support"><LifeBuoy size={15} /> Trung tâm hỗ trợ</Link>
                      {isAdmin(user) && (
                        <Link to="/admin"><LayoutDashboard size={15} /> Bảng điều hành</Link>
                      )}
                      <div className="divider" />
                      <button type="button" onClick={onLogout}><LogOut size={15} /> Đăng xuất</button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="row" style={{ gap: 8 }}>
                  <Link to="/login" className="btn btn-sm btn-ghost">
                    <LogIn size={14} /> Đăng nhập
                  </Link>
                  <Link to="/register" className="btn btn-sm btn-primary">
                    Đăng ký
                  </Link>
                </div>
              )}

              <button
                type="button"
                className="icon-btn mobile-only"
                onClick={() => setDrawerOpen(true)}
                aria-label="Mở menu"
              >
                <Menu size={18} />
              </button>
            </div>
          </div>

          <div className="nav-scroll desktop-nav">
            <nav className="nav" aria-label="Điều hướng chính">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => cx('nav-item', isActive && 'is-active')}
                >
                  <item.icon />
                  {item.label}
                  {item.badge > 0 && <span className="nav-badge">{item.badge > 99 ? '99+' : item.badge}</span>}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      </header>

      <div className={cx('drawer-nav', drawerOpen && 'open')} aria-hidden={!drawerOpen}>
        <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} />
        <div className="drawer-panel">
          <div className="between" style={{ marginBottom: 14 }}>
            <span className="eyebrow">ĐIỀU HƯỚNG</span>
            <button type="button" className="icon-btn" onClick={() => setDrawerOpen(false)} aria-label="Đóng menu">
              <X size={16} />
            </button>
          </div>
          <nav className="nav" style={{ flexDirection: 'column' }}>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cx('nav-item', isActive && 'is-active')}
              >
                <item.icon />
                {item.label}
                {item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
              </NavLink>
            ))}
            {isAdmin(user) && (
              <NavLink to="/admin" className={({ isActive }) => cx('nav-item', isActive && 'is-active')}>
                <LayoutDashboard />
                Bảng điều hành
              </NavLink>
            )}
          </nav>
          <div className="divider" style={{ margin: '14px 0' }} />
          <div className="stack-sm">
            <NavLink to="/calendar" className="nav-item"><Settings size={16} /> Lịch hoạt động</NavLink>
            <NavLink to="/archive" className="nav-item"><Database size={16} /> Kho lưu trữ</NavLink>
            {!user && <NavLink to="/login" className="nav-item"><LogIn size={16} /> Đăng nhập</NavLink>}
          </div>
        </div>
      </div>

      <main className="page">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <div className="row" style={{ gap: 10 }}>
              <span className="brand-mark" style={{ width: 34, height: 34 }}>
                <Hexagon size={18} strokeWidth={1.4} />
              </span>
              <div>
                <div className="brand-name" style={{ fontSize: '0.92rem' }}>RETAKE</div>
                <div className="brand-sub">GHA · Group Roleplay</div>
              </div>
            </div>
            <p>
              Hệ thống điều hành của GHA cho thế giới RETAKE: hồ sơ diễn viên, phim dị biến, nhiệm vụ,
              kho dữ liệu và toàn bộ hoạt động của Group. Roleplay diễn ra bên ngoài website.
            </p>
          </div>
          <div className="footer-col">
            <h5>Khu vực</h5>
            <Link to="/films">Phim</Link>
            <Link to="/missions">Nhiệm vụ</Link>
            <Link to="/events">Sự kiện</Link>
            <Link to="/teams">Đoàn đội</Link>
            <Link to="/characters">Hồ sơ diễn viên</Link>
          </div>
          <div className="footer-col">
            <h5>Hệ thống</h5>
            <Link to="/codex">Kho dữ liệu RETAKE</Link>
            <Link to="/leaderboard">Bảng xếp hạng</Link>
            <Link to="/calendar">Lịch hoạt động</Link>
            <Link to="/archive">Kho lưu trữ</Link>
            <Link to="/account/support">Trung tâm hỗ trợ</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} GHA — RETAKE OPERATIONS · {settings.version || 'v1.0.0'}</span>
          <span className="row" style={{ gap: 14 }}>
            {settings.facebook_url && (
              <a href={settings.facebook_url} target="_blank" rel="noreferrer noopener" style={{ color: 'inherit' }}>
                FACEBOOK
              </a>
            )}
            {settings.discord_url && (
              <a href={settings.discord_url} target="_blank" rel="noreferrer noopener" style={{ color: 'inherit' }}>
                DISCORD
              </a>
            )}
            {settings.contact_email && (
              <a href={`mailto:${settings.contact_email}`} style={{ color: 'inherit' }}>
                {settings.contact_email}
              </a>
            )}
            <span>PHIÊN {sessionCode}</span>
          </span>
        </div>
      </footer>

      <MusicDock url={settings.music_url} label={settings.music_label} />
    </div>
  );
}
