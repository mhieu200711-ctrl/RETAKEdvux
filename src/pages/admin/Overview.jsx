import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Clock, Users } from 'lucide-react';
import { api } from '../../lib/api.js';
import { Avatar, Badge, Empty, Loader, Panel, Stat } from '../../components/ui.jsx';
import { fmtDateTime, fmtNum, fmtRelative } from '../../lib/format.js';

const ACTION_LABEL = {
  'character.review': 'Duyệt hồ sơ OC',
  'rt.adjust': 'Điều chỉnh RT',
  'film.result': 'Nhập kết quả phim',
  'settings.update': 'Cập nhật cấu hình',
  'support.reply': 'Phản hồi hỗ trợ',
  'character.create': 'Tạo hồ sơ OC',
};

export default function Overview({ onNavigate }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/overview')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert alert--danger">{error}</div>;
  if (!data) return <Loader label="ĐANG TỔNG HỢP TRUNG TÂM ĐIỀU HÀNH" />;

  const { stats, alerts, pendingCharacters, pendingRegs, recentRt, recentAudit } = data;

  return (
    <div className="stack">
      <div className="grid-4">
        <Stat label="Người chơi" value={stats.players} hint={`${stats.locked} tài khoản bị khóa`} />
        <Stat label="Hồ sơ chờ duyệt" value={stats.pending_characters} hint={`${stats.characters} đã duyệt`} />
        <Stat label="Đăng ký phim chờ" value={stats.pending_film_regs} hint={`${stats.pending_mission_regs} đăng ký hoạt động`} />
        <Stat label="Yêu cầu hỗ trợ" value={stats.open_tickets} hint="Đang mở" />
        <Stat label="Phim đang mở" value={stats.films_open} hint={`${stats.films_running} đang diễn ra`} />
        <Stat label="RT hôm nay" value={stats.rt_today} hint="Tổng biến động trong ngày" />
        <Stat label="Đoàn đội" value={stats.teams} hint={`${stats.pending_teams} chờ duyệt`} />
        <Stat label="Thực thể" value={stats.entities} hint="Hồ sơ trong kho dữ liệu" />
      </div>

      {alerts.length > 0 && (
        <Panel kicker="CẢNH BÁO HỆ THỐNG" title="Cần chú ý">
          <div className="stack-sm">
            {alerts.map((alert, index) => (
              <div
                key={index}
                className={`alert${alert.level === 'critical' ? ' alert--danger' : alert.level === 'warning' ? ' alert--warn' : ''}`}
              >
                <AlertTriangle />
                <span>{alert.text}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid-2">
        <Panel
          kicker="HỒ SƠ CHỜ DUYỆT"
          title="Đang chờ xử lý"
          actions={
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate('characters')}>
              Mở duyệt hồ sơ <ArrowRight size={13} />
            </button>
          }
        >
          {pendingCharacters.length ? (
            <div className="stack-sm">
              {pendingCharacters.map((character) => (
                <div key={character.id} className="row" style={{ gap: 10 }}>
                  <Avatar src={character.avatar_url} name={character.name} size="sm" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{character.name}</div>
                    <div className="mono tiny muted">{character.code} · {character.owner_name}</div>
                  </div>
                  <span className="mono tiny muted">{fmtRelative(character.created_at)}</span>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Không có hồ sơ chờ duyệt" />
          )}
        </Panel>

        <Panel
          kicker="ĐĂNG KÝ PHIM"
          title="Cần xử lý"
          actions={
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate('films')}>
              Mở bảng phim <ArrowRight size={13} />
            </button>
          }
        >
          {pendingRegs.length ? (
            <div className="stack-sm">
              {pendingRegs.map((reg) => (
                <div key={reg.id} className="row" style={{ gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{reg.character_name}</div>
                    <div className="mono tiny muted">{reg.film_code} · {reg.title}</div>
                  </div>
                  <span className="mono tiny muted">{fmtRelative(reg.created_at)}</span>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Không có đăng ký chờ duyệt" />
          )}
        </Panel>
      </div>

      <div className="grid-2">
        <Panel kicker="GIAO DỊCH RT" title="Biến động gần đây" flush>
          {recentRt.length ? (
            <div className="table-wrap" style={{ border: 0 }}>
              <table className="table table--compact">
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Lý do</th>
                    <th className="num">RT</th>
                    <th>Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRt.map((row) => (
                    <tr key={row.id}>
                      <td><strong>{row.user_name}</strong><div className="mono tiny muted">{row.user_code}</div></td>
                      <td className="tiny">{row.reason}</td>
                      <td className="num" style={{ color: row.amount > 0 ? 'var(--ok)' : 'var(--danger)' }}>
                        {row.amount > 0 ? '+' : ''}{fmtNum(row.amount)}
                      </td>
                      <td className="mono tiny">{fmtDateTime(row.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="panel-body"><Empty title="Chưa có giao dịch" /></div>
          )}
        </Panel>

        <Panel
          kicker="NHẬT KÝ QUẢN TRỊ"
          title="Thao tác gần đây"
          actions={
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate('audit')}>
              Toàn bộ nhật ký <ArrowRight size={13} />
            </button>
          }
        >
          {recentAudit.length ? (
            <div className="timeline">
              {recentAudit.map((row) => (
                <div className="timeline-item" key={row.id}>
                  <span className="timeline-dot" />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                      {ACTION_LABEL[row.action] || row.action}
                    </div>
                    <div className="tiny dim">
                      {row.actor_name || 'Hệ thống'} · {row.entity}
                      {row.entity_id ? ` #${row.entity_id}` : ''}
                      {row.reason ? ` · ${row.reason}` : ''}
                    </div>
                  </div>
                  <span className="timeline-time">{fmtRelative(row.created_at)}</span>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Chưa có nhật ký" />
          )}
        </Panel>
      </div>

      <Panel kicker="TRẠNG THÁI HỆ THỐNG" title="Vận hành">
        <div className="row-wrap">
          <Badge tone="ok">API hoạt động</Badge>
          <Badge tone="info"><Clock size={12} /> {fmtDateTime(new Date().toISOString())}</Badge>
          <Badge tone="violet"><Users size={12} /> {stats.players} diễn viên</Badge>
          <Badge tone="muted">{stats.films_running} phim đang diễn ra</Badge>
        </div>
      </Panel>
    </div>
  );
}
