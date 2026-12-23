import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { api } from '../lib/api.js';
import { Empty, Loader, SectionHead, Tabs } from '../components/ui.jsx';
import { fmtDateTime, parseDate } from '../lib/format.js';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const pad = (n) => String(n).padStart(2, '0');

export default function Calendar() {
  const [events, setEvents] = useState(null);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [view, setView] = useState('month');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/calendar')
      .then((data) => setEvents(data.events))
      .catch((err) => setError(err.message));
  }, []);

  const byDate = useMemo(() => {
    const map = new Map();
    for (const event of events || []) {
      const date = parseDate(event.date);
      if (!date) continue;
      const key = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(event);
    }
    return map;
  }, [events]);

  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - offset);
    return Array.from({ length: 42 }).map((_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [cursor]);

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const upcoming = (events || []).filter((event) => {
    const date = parseDate(event.date);
    return date && date >= new Date(today.getFullYear(), today.getMonth(), today.getDate());
  });

  if (error) return <div className="alert alert--danger">{error}</div>;
  if (!events) return <Loader label="ĐANG TẢI LỊCH HOẠT ĐỘNG" />;

  return (
    <div className="stack">
      <SectionHead
        kicker="ĐIỀU PHỐI THỜI GIAN"
        title="Lịch hoạt động"
        desc="Thời gian mở/đóng đăng ký, lịch bắt đầu và kết thúc phim, hạn nhiệm vụ và thời gian diễn ra sự kiện."
        actions={
          <Tabs
            items={[
              { key: 'month', label: 'Lịch tháng' },
              { key: 'list', label: 'Danh sách' },
            ]}
            value={view}
            onChange={setView}
          />
        }
      />

      {view === 'month' ? (
        <div className="panel" style={{ padding: 16 }}>
          <div className="between" style={{ marginBottom: 12 }}>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="icon-btn" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label="Tháng trước">
                <ChevronLeft size={16} />
              </button>
              <button type="button" className="icon-btn" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label="Tháng sau">
                <ChevronRight size={16} />
              </button>
              <strong style={{ fontSize: '1rem' }}>
                Tháng {cursor.getMonth() + 1} / {cursor.getFullYear()}
              </strong>
            </div>
            <div className="row-wrap tiny muted">
              <span className="row" style={{ gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: 'rgba(60,230,255,.5)' }} /> Phim</span>
              <span className="row" style={{ gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: 'rgba(163,130,255,.5)' }} /> Nhiệm vụ / sự kiện</span>
            </div>
          </div>
          <div className="calendar-grid">
            {WEEKDAYS.map((day) => (
              <div key={day} className="calendar-head">{day}</div>
            ))}
            {cells.map((date) => {
              const key = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
              const items = byDate.get(key) || [];
              const outside = date.getMonth() !== cursor.getMonth();
              return (
                <div key={key} className={`calendar-cell${outside ? ' is-outside' : ''}${key === todayKey ? ' is-today' : ''}`}>
                  <span className="calendar-day">{date.getDate()}</span>
                  {items.slice(0, 3).map((event, index) => (
                    <Link
                      key={`${event.ref}-${event.phase}-${index}`}
                      to={event.link}
                      className={`calendar-event${event.kind !== 'film' ? ' calendar-event--mission' : ''}`}
                      title={`${event.phase}: ${event.title}`}
                    >
                      {event.phase}
                    </Link>
                  ))}
                  {items.length > 3 && <span className="tiny muted">+{items.length - 3}</span>}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="panel">
          {upcoming.length ? (
            <div className="timeline" style={{ padding: '6px 18px' }}>
              {upcoming.map((event, index) => (
                <div className="timeline-item" key={`${event.ref}-${event.phase}-${index}`}>
                  <span className="timeline-dot" style={{ background: event.kind === 'film' ? 'var(--cyan)' : 'var(--violet)' }} />
                  <div>
                    <div className="row-wrap" style={{ gap: 8 }}>
                      <strong>{event.title}</strong>
                      <span className="tag">{event.phase}</span>
                    </div>
                    <Link to={event.link} className="mono tiny" style={{ color: 'var(--cyan)' }}>{event.ref}</Link>
                  </div>
                  <span className="timeline-time">{fmtDateTime(event.date)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="panel-body">
              <Empty title="Chưa có hoạt động sắp tới" icon={<CalendarDays />} />
            </div>
          )}
        </div>
      )}

      <div className="panel" style={{ padding: 16 }}>
        <div className="row-wrap small muted">
          <List size={14} />
          {events.length} mốc thời gian đang được theo dõi · hiển thị theo giờ địa phương của bạn.
        </div>
      </div>
    </div>
  );
}
