import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, Inbox, X } from 'lucide-react';
import { cx, initials } from '../lib/format.js';

/* ------------------------------------------------------------- imagery --- */

export function SmartImage({ src, alt = '', className = '', label = 'RETAKE' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return (
      <div
        className={cx('smart-fallback', className)}
        style={{
          width: '100%',
          height: '100%',
          display: 'grid',
          placeItems: 'center',
          background:
            'linear-gradient(150deg, rgba(28,52,82,.9), rgba(8,15,26,.95) 55%, rgba(36,26,64,.9))',
          color: 'rgba(160,205,230,.55)',
          fontFamily: 'var(--font-mono)',
          fontSize: '0.66rem',
          letterSpacing: '0.22em',
          textAlign: 'center',
          padding: '10px',
        }}
      >
        {label}
      </div>
    );
  }
  return <img src={src} alt={alt} className={className} loading="lazy" onError={() => setFailed(true)} />;
}

export function Avatar({ src, name = '', size = '', className = '' }) {
  return (
    <div className={cx('avatar', size && `avatar--${size}`, className)} title={name || undefined}>
      {src ? <SmartImage src={src} alt={name} label={initials(name)} /> : <span>{initials(name)}</span>}
    </div>
  );
}

/* -------------------------------------------------------------- badges --- */

export function Badge({ tone = 'info', children, className = '' }) {
  return <span className={cx('badge', `badge--${tone}`, className)}>{children}</span>;
}

export function StatusBadge({ map, value, fallback }) {
  const entry = map?.[value] ?? { label: fallback ?? value ?? '—', tone: 'muted' };
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}

export function SampleBadge({ value }) {
  if (!value) return null;
  return (
    <span className="badge badge--sample" title="Dữ liệu mẫu dùng để kiểm tra, không phải dữ liệu thật.">
      MẪU
    </span>
  );
}

/* -------------------------------------------------------------- panels --- */

export function Panel({ title, kicker, actions, children, className = '', bodyClassName = '', flush = false, tech = false }) {
  return (
    <section className={cx('panel', tech && 'tech-corners', className)}>
      {(title || actions) && (
        <header className="panel-head">
          <div>
            {kicker && <div className="eyebrow">{kicker}</div>}
            {title && <h3>{title}</h3>}
          </div>
          {actions && <div className="row-wrap">{actions}</div>}
        </header>
      )}
      <div className={cx('panel-body', flush && 'panel--flush', bodyClassName)}>{children}</div>
    </section>
  );
}

export function SectionHead({ kicker, title, desc, actions }) {
  return (
    <div className="between" style={{ marginBottom: 16 }}>
      <div>
        {kicker && <div className="eyebrow" style={{ marginBottom: 6 }}>{kicker}</div>}
        <h2 className="section-title">{title}</h2>
        {desc && <p className="small dim" style={{ marginTop: 6, maxWidth: '65ch' }}>{desc}</p>}
      </div>
      {actions && <div className="row-wrap">{actions}</div>}
    </div>
  );
}

/* --------------------------------------------------------------- stats --- */

export function CountUp({ value = 0, duration = 900 }) {
  const [display, setDisplay] = useState(0);
  const previous = useRef(0);
  useEffect(() => {
    const from = previous.current;
    const to = Number(value) || 0;
    previous.current = to;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(to);
      return undefined;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return <>{new Intl.NumberFormat('vi-VN').format(display)}</>;
}

export function Stat({ label, value, hint, animate = true }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{animate ? <CountUp value={value} /> : value}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  );
}

export function Meter({ label, value, max = 100, tone = '', suffix }) {
  const pct = Math.max(0, Math.min(100, (Number(value) / (max || 1)) * 100));
  return (
    <div className="meter">
      <div className="meter-head">
        <span>{label}</span>
        <b>
          {value}
          {suffix ?? `/${max}`}
        </b>
      </div>
      <div className="meter-track">
        <div className={cx('meter-fill', tone && `meter-fill--${tone}`)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function ScoreDots({ value = 0, max = 5, tone = '' }) {
  return (
    <div className="score-dots" aria-label={`${value}/${max}`}>
      {Array.from({ length: max }).map((_, index) => (
        <span key={index} className={cx('score-dot', index < value && 'on', index < value && tone === 'violet' && 'on--violet')} />
      ))}
    </div>
  );
}

export function BarChart({ data = [] }) {
  const max = Math.max(1, ...data.map((item) => Math.abs(item.value)));
  return (
    <div className="bar-chart">
      {data.map((item) => (
        <div className="bar-chart-col" key={item.label} title={`${item.label}: ${item.value}`}>
          <div
            className="bar-chart-bar"
            style={{
              height: `${Math.max(3, (Math.abs(item.value) / max) * 100)}%`,
              background: item.value < 0 ? 'linear-gradient(180deg, #ff5f78, rgba(255,95,120,.25))' : undefined,
            }}
          />
          <span className="bar-chart-label">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- forms --- */

export function Field({ label, hint, className = '', children }) {
  return (
    <label className={cx('field', className)}>
      {label && <span className="field-label">{label}</span>}
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

/* ------------------------------------------------------------ feedback --- */

export function Loader({ label = 'ĐANG TẢI DỮ LIỆU' }) {
  return (
    <div className="loader">
      <div className="loader-bar" />
      <span>{label}</span>
    </div>
  );
}

export function Empty({ title = 'Chưa có dữ liệu', desc, action, icon }) {
  return (
    <div className="empty">
      {icon || <Inbox />}
      <h4>{title}</h4>
      {desc && <p className="small">{desc}</p>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}

export function Alert({ tone = 'info', children }) {
  const Icon = tone === 'danger' || tone === 'warn' ? AlertTriangle : tone === 'ok' ? CheckCircle2 : Info;
  return (
    <div className={cx('alert', tone !== 'info' && `alert--${tone}`)}>
      <Icon />
      <div>{children}</div>
    </div>
  );
}

export function Modal({ open, onClose, title, kicker, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}>
      <div className={cx('modal', wide && 'modal--wide')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            {kicker && <div className="eyebrow">{kicker}</div>}
            <h3>{title}</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Tabs({ items, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={value === item.key}
          className={cx('tab', value === item.key && 'is-active')}
          onClick={() => onChange(item.key)}
        >
          {item.label}
          {item.count != null && <span className="mono tiny" style={{ marginLeft: 6, opacity: 0.7 }}>{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- toast --- */

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, type = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((current) => [...current, { id, message, type }]);
    setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 4200);
  }, []);
  const value = useMemo(
    () => ({
      toast: push,
      success: (message) => push(message, 'ok'),
      error: (message) => push(message, 'error'),
    }),
    [push]
  );
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className={cx('toast', item.type === 'error' && 'toast--error', item.type === 'ok' && 'toast--ok')}>
            {item.type === 'error' ? <AlertTriangle /> : <CheckCircle2 />}
            <span>{item.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

/* ------------------------------------------------------------ utilities --- */

export function ExternalLinks({ links = [], label = 'BÀI VIẾT GỐC' }) {
  if (!links?.length) return null;
  return (
    <div className="row-wrap">
      {links.map((link, index) => (
        <a
          key={`${link.url}-${index}`}
          className="btn btn-sm"
          href={link.url}
          target="_blank"
          rel="noreferrer noopener"
        >
          {index === 0 ? label : link.label || 'LIÊN KẾT'}
          <span aria-hidden>↗</span>
        </a>
      ))}
    </div>
  );
}

export function DataList({ items }) {
  return (
    <dl className="kv">
      {items.map((item) => (
        <div key={item.label} style={{ display: 'contents' }}>
          <dt>{item.label}</dt>
          <dd>{item.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
