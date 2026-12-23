import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Badge, Empty, Loader, Panel, SectionHead, Tabs, useToast } from '../components/ui.jsx';
import { fmtDateTime, fmtRelative } from '../lib/format.js';

const KIND_TONE = {
  character: 'violet',
  film: 'info',
  mission: 'info',
  rt: 'ok',
  team: 'violet',
  account: 'muted',
  support: 'warn',
  notice: 'info',
  system: 'muted',
};

export default function Notifications() {
  const { refresh } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('all');

  const load = () =>
    api
      .get('/me/notifications')
      .then(setData)
      .catch((err) => toast.error(err.message));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markAll = async () => {
    await api.post('/me/notifications/read', { all: true });
    toast.success('Đã đánh dấu tất cả là đã đọc.');
    await load();
    refresh();
  };

  const open = async (item) => {
    if (!item.read_at) {
      await api.post('/me/notifications/read', { ids: [item.id] });
      refresh();
    }
    if (item.link) navigate(item.link);
    else load();
  };

  if (!data) return <Loader label="ĐANG TẢI THÔNG BÁO" />;

  const rows = filter === 'unread' ? data.rows.filter((item) => !item.read_at) : data.rows;

  return (
    <div className="stack">
      <SectionHead
        kicker="TRUNG TÂM THÔNG BÁO"
        title="Thông báo"
        desc="Thông báo được lưu trữ vĩnh viễn trong tài khoản của bạn."
        actions={
          <div className="row-wrap">
            <Tabs
              items={[
                { key: 'all', label: 'Tất cả', count: data.rows.length },
                { key: 'unread', label: 'Chưa đọc', count: data.unread },
              ]}
              value={filter}
              onChange={setFilter}
            />
            <button type="button" className="btn btn-sm" onClick={markAll} disabled={!data.unread}>
              <CheckCheck size={14} /> Đọc tất cả
            </button>
          </div>
        }
      />

      <Panel flush>
        {rows.length ? (
          <div>
            {rows.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => open(item)}
                style={{
                  display: 'flex',
                  gap: 14,
                  width: '100%',
                  textAlign: 'left',
                  padding: '14px 18px',
                  background: item.read_at ? 'transparent' : 'rgba(60,230,255,0.045)',
                  border: 0,
                  borderBottom: '1px solid rgba(104,178,214,0.08)',
                  cursor: 'pointer',
                  color: 'inherit',
                  alignItems: 'flex-start',
                }}
              >
                <span className={`dot${item.read_at ? '' : ''}`} style={{ marginTop: 8, background: item.read_at ? '#3a4d63' : undefined, animation: item.read_at ? 'none' : undefined }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.9rem' }}>{item.title}</strong>
                    <Badge tone={KIND_TONE[item.kind] || 'muted'}>{item.kind}</Badge>
                    {!item.read_at && <Badge tone="info">MỚI</Badge>}
                  </span>
                  <span className="small dim" style={{ display: 'block', marginTop: 3 }}>{item.body}</span>
                </span>
                <span className="mono tiny muted" style={{ whiteSpace: 'nowrap' }} title={fmtDateTime(item.created_at)}>
                  {fmtRelative(item.created_at)}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="panel-body">
            <Empty title="Không có thông báo" desc="Mọi thứ đang ổn." icon={<Bell />} />
          </div>
        )}
      </Panel>
    </div>
  );
}
