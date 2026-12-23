import { useCallback, useEffect, useState } from 'react';
import { LifeBuoy, Send } from 'lucide-react';
import { api } from '../../lib/api.js';
import {
  Badge,
  Empty,
  Field,
  Loader,
  Panel,
  StatusBadge,
  useToast,
} from '../../components/ui.jsx';
import { TICKET_CATEGORY, TICKET_STATUS, fmtDateTime } from '../../lib/format.js';

export default function SupportDesk() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      api
        .get('/admin/support')
        .then((payload) => {
          setData(payload);
          setSelectedId((current) => current ?? payload.tickets[0]?.id ?? null);
        })
        .catch((err) => toast.error(err.message)),
    [toast]
  );

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return <Loader label="ĐANG TẢI YÊU CẦU HỖ TRỢ" />;

  const ticket = data.tickets.find((item) => item.id === selectedId) || null;
  const replies = ticket ? data.replies.filter((item) => item.ticket_id === ticket.id) : [];

  const send = async (close = false) => {
    if (!ticket || !reply.trim()) return;
    setBusy(true);
    try {
      await api.post(`/admin/support/${ticket.id}/reply`, { body: reply, close });
      toast.success('Đã gửi phản hồi.');
      setReply('');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (status) => {
    if (!ticket) return;
    setBusy(true);
    try {
      await api.patch(`/admin/support/${ticket.id}`, { status });
      toast.success('Đã cập nhật trạng thái.');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="split">
      <Panel kicker="YÊU CẦU" title={`Hộp thư hỗ trợ (${data.tickets.length})`} flush>
        {data.tickets.length ? (
          <div>
            {data.tickets.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '12px 16px',
                  border: 0,
                  borderBottom: '1px solid rgba(104,178,214,.08)',
                  background: item.id === selectedId ? 'rgba(60,230,255,.07)' : 'transparent',
                  color: 'inherit',
                  cursor: 'pointer',
                }}
              >
                <div className="between" style={{ gap: 8 }}>
                  <span className="mono tiny muted">{item.code}</span>
                  <StatusBadge map={TICKET_STATUS} value={item.status} />
                </div>
                <div style={{ fontWeight: 600, marginTop: 3 }}>{item.subject}</div>
                <div className="tiny muted">{item.user_name} · {TICKET_CATEGORY[item.category]} · {fmtDateTime(item.created_at)}</div>
              </button>
            ))}
          </div>
        ) : (
          <div className="panel-body"><Empty title="Không có yêu cầu" icon={<LifeBuoy />} /></div>
        )}
      </Panel>

      <Panel kicker={ticket?.code || 'HỘI THOẠI'} title={ticket?.subject || 'Chọn một yêu cầu'}>
        {ticket ? (
          <div className="stack-sm">
            <div className="row-wrap">
              <Badge tone="muted">{TICKET_CATEGORY[ticket.category]}</Badge>
              <StatusBadge map={TICKET_STATUS} value={ticket.status} />
              <span className="mono tiny muted">{ticket.user_name} ({ticket.user_code})</span>
            </div>
            <div className="notice">
              <div className="notice-body" style={{ color: 'var(--text)' }}>{ticket.body}</div>
              <div className="notice-time">{fmtDateTime(ticket.created_at)}</div>
            </div>
            {replies.map((item) => (
              <div key={item.id} className="notice" style={{ borderLeftColor: item.author_role && item.author_role !== 'player' ? 'var(--cyan)' : 'var(--violet)' }}>
                <div className="notice-title">{item.author_name || 'Hệ thống'}</div>
                <div className="notice-body">{item.body}</div>
                <div className="notice-time">{fmtDateTime(item.created_at)}</div>
              </div>
            ))}
            <Field label="Phản hồi">
              <textarea className="textarea" rows={4} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Nội dung phản hồi gửi tới người chơi…" />
            </Field>
            <div className="row-wrap">
              <button type="button" className="btn btn-primary" onClick={() => send(false)} disabled={busy || !reply.trim()}>
                <Send size={14} /> Gửi phản hồi
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => send(true)} disabled={busy || !reply.trim()}>
                Gửi và đóng
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setStatus('processing')} disabled={busy}>
                Đang xử lý
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setStatus('closed')} disabled={busy}>
                Đóng yêu cầu
              </button>
            </div>
          </div>
        ) : (
          <Empty title="Chưa chọn yêu cầu" />
        )}
      </Panel>
    </div>
  );
}
