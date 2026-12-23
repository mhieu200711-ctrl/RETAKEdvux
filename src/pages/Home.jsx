import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Clapperboard,
  Crosshair,
  Database,
  Hexagon,
  Radio,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { FilmCard, MissionCard, TeamCard } from '../components/cards.jsx';
import { Alert, Avatar, Badge, Empty, Loader, Panel, SectionHead, Stat, SmartImage } from '../components/ui.jsx';
import { fmtDateTime, fmtNum, fmtRelative } from '../lib/format.js';

const ACTIVITY_LABEL = {
  character: { text: 'Hồ sơ diễn viên mới được duyệt', tone: 'ok' },
  result: { text: 'Phim vừa ghi nhận kết quả', tone: 'violet' },
  team: { text: 'Đoàn đội đang hoạt động', tone: 'info' },
};

export default function Home() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/home')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const sessionCode = useMemo(
    () => `RTK-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    []
  );

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loader label="ĐANG KẾT NỐI TRUNG TÂM ĐIỀU HÀNH" />;

  const { stats, announcements, films, missions, teams, achievements, activity, system } = data;
  const endings = stats.endings || {};

  return (
    <div className="stack" style={{ gap: 26 }}>
      <section className="hero">
        <div className="hero-media">
          <SmartImage src={system.hero_image} alt="RETAKE" label="RETAKE // NO SIGNAL" />
        </div>
        <div className="hero-grid" />
        <div className="hero-scan" />
        <div className="hero-content">
          <div className="hero-brand">
            <span className="brand-mark">
              <Hexagon size={26} strokeWidth={1.3} />
            </span>
            <div>
              <div className="eyebrow">GHA · OPERATIONS NETWORK</div>
              <div className="brand-sub" style={{ marginTop: 3 }}>HỒ SƠ MẬT · CẤP TRUY CẬP 07</div>
            </div>
          </div>
          <h1 className="hero-title">RETAKE</h1>
          <p className="hero-tagline">{system.tagline}</p>
          <div className="hero-meta">
            <span className="sys-chip">
              <span className="dot" /> HỆ THỐNG <b>{system.ops_status || 'ONLINE'}</b>
            </span>
            <span className="sys-chip">MÃ PHIÊN <b>{sessionCode}</b></span>
            <span className="sys-chip">DIỄN VIÊN <b>{fmtNum(stats.players)}</b></span>
            <span className="sys-chip">PHIM ĐANG MỞ <b>{stats.films}</b></span>
          </div>
          <div className="hero-actions">
            <Link className="btn btn-primary" to="/films">
              Khám phá phim <ArrowRight size={16} />
            </Link>
            <Link className="btn" to={user ? '/account' : '/register'}>
              {user ? 'Vào hồ sơ của tôi' : 'Tạo hồ sơ diễn viên'}
            </Link>
            <Link className="btn btn-ghost" to="/codex">
              <Database size={15} /> Kho dữ liệu
            </Link>
          </div>
        </div>
        <div className="hero-side">
          <span>TRUNG TÂM ĐIỀU HÀNH RETAKE</span>
          <span>{fmtDateTime(system.server_time)}</span>
          <span style={{ color: 'rgba(60,230,255,.75)' }}>SIGNAL · ENCRYPTED · LEVEL 07</span>
        </div>
      </section>

      <section className="grid-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <Stat label="Diễn viên" value={stats.players} hint="Tài khoản đang hoạt động" />
        <Stat label="Hồ sơ đã duyệt" value={stats.characters} hint="OC sẵn sàng tham gia" />
        <Stat label="Phim" value={stats.films} hint="Chưa lưu trữ" />
        <Stat label="Đoàn đội" value={stats.teams} hint="Đang hoạt động" />
        <Stat label="Nhiệm vụ xong" value={stats.missions_done} hint="Đã xác nhận hoàn thành" />
        <Stat label="RT đã trao" value={stats.rt_issued} hint="Tổng cộng dồn" />
      </section>

      <div className="split">
        <div className="stack">
          <div>
            <SectionHead
              kicker="PHÒNG CHIẾU ĐANG MỞ"
              title="Phim đang mở đăng ký"
              desc="Hồ sơ đã duyệt có thể đăng ký tham gia. Mức thưởng Ending do ban điều hành thiết lập trước khi mở."
              actions={
                <Link to="/films" className="btn btn-sm btn-ghost">
                  Tất cả phim <ArrowRight size={14} />
                </Link>
              }
            />
            {films.length ? (
              <div className="grid-cards">
                {films.slice(0, 4).map((film) => (
                  <FilmCard key={film.id} film={film} />
                ))}
              </div>
            ) : (
              <Empty title="Chưa có phim nào đang mở" desc="Ban điều hành sẽ công bố khi có suất chiếu mới." icon={<Clapperboard />} />
            )}
          </div>

          <div>
            <SectionHead
              kicker="BẢNG ĐIỀU PHỐI"
              title="Nhiệm vụ và sự kiện đang diễn ra"
              actions={
                <Link to="/missions" className="btn btn-sm btn-ghost">
                  Tất cả hoạt động <ArrowRight size={14} />
                </Link>
              }
            />
            {missions.length ? (
              <div className="grid-2">
                {missions.slice(0, 4).map((mission) => (
                  <MissionCard key={mission.id} item={mission} />
                ))}
              </div>
            ) : (
              <Empty title="Không có hoạt động nào" icon={<Crosshair />} />
            )}
          </div>
        </div>

        <aside className="side-stack">
          <Panel
            kicker="TRUNG TÂM THÔNG TIN"
            title="Thông báo và cảnh báo"
            actions={<Link to="/notifications" className="btn btn-sm btn-ghost">Xem</Link>}
          >
            <div className="stack-sm">
              {announcements.length ? (
                announcements.map((item) => (
                  <div
                    key={item.id}
                    className={`notice${item.level === 'warning' ? ' notice--warning' : item.level === 'critical' ? ' notice--critical' : ''}`}
                  >
                    <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                      <span className="notice-title">{item.title}</span>
                      {item.pinned ? <Badge tone="violet">GHIM</Badge> : null}
                    </div>
                    <div className="notice-body">{item.body}</div>
                    <div className="notice-time">{fmtRelative(item.created_at).toUpperCase()}</div>
                  </div>
                ))
              ) : (
                <Empty title="Chưa có thông báo" desc="Mọi tín hiệu đang ở mức bình thường." />
              )}
            </div>
          </Panel>

          <Panel kicker="TÍN HIỆU VẬN HÀNH" title="Trạng thái hệ thống">
            <div className="stack-sm">
              <div className="between">
                <span className="small dim">Tình trạng kết nối</span>
                <Badge tone="ok">
                  <Radio size={12} /> {system.ops_status || 'ONLINE'}
                </Badge>
              </div>
              <div className="between">
                <span className="small dim">Lượt khởi chạy lại (NG)</span>
                <span className="mono">{stats.ng_runs}</span>
              </div>
              <div className="between">
                <span className="small dim">Thực thể trong kho</span>
                <span className="mono">{stats.entities}</span>
              </div>
              <div className="divider" />
              <div className="tag-list">
                <span className="tag">Hidden · {endings.hidden || 0}</span>
                <span className="tag">Good · {endings.good || 0}</span>
                <span className="tag">Normal · {endings.normal || 0}</span>
                <span className="tag">Bad · {endings.bad || 0}</span>
              </div>
              <div className="divider" />
              <div className="stack-sm">
                <Link to="/calendar" className="row small" style={{ color: 'var(--text-dim)' }}>
                  <Activity size={14} /> Lịch hoạt động <ArrowRight size={13} style={{ marginLeft: 'auto' }} />
                </Link>
                <Link to="/leaderboard" className="row small" style={{ color: 'var(--text-dim)' }}>
                  <Trophy size={14} /> Bảng xếp hạng <ArrowRight size={13} style={{ marginLeft: 'auto' }} />
                </Link>
                <Link to="/archive" className="row small" style={{ color: 'var(--text-dim)' }}>
                  <Database size={14} /> Kho lưu trữ <ArrowRight size={13} style={{ marginLeft: 'auto' }} />
                </Link>
              </div>
            </div>
          </Panel>
        </aside>
      </div>

      <div>
        <SectionHead
          kicker="KHU VỰC KHÁM PHÁ"
          title="Đoàn đội nổi bật"
          actions={
            <Link to="/teams" className="btn btn-sm btn-ghost">
              Tất cả đoàn đội <ArrowRight size={14} />
            </Link>
          }
        />
        {teams.length ? (
          <div className="grid-3">
            {teams.map((team) => (
              <TeamCard key={team.id} team={team} />
            ))}
          </div>
        ) : (
          <Empty title="Chưa có đoàn đội nào" icon={<Shield />} />
        )}
      </div>

      <div className="grid-2">
        <Panel kicker="THÀNH TÍCH MỚI" title="Vinh danh diễn viên">
          {achievements.length ? (
            <div className="timeline">
              {achievements.map((item, index) => (
                <div className="timeline-item" key={`${item.character_code}-${index}`}>
                  <span className="timeline-dot" />
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {item.icon} {item.name}
                    </div>
                    <div className="small dim">
                      {item.character_name} · <span className="mono tiny">{item.character_code}</span>
                    </div>
                  </div>
                  <span className="timeline-time">{fmtRelative(item.created_at)}</span>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Chưa có thành tích" icon={<Trophy />} />
          )}
        </Panel>

        <Panel kicker="NHẬT KÝ HOẠT ĐỘNG" title="Hoạt động gần đây">
          {activity.length ? (
            <div className="timeline">
              {activity.map((item, index) => {
                const meta = ACTIVITY_LABEL[item.type] || { text: 'Hoạt động', tone: 'info' };
                const link =
                  item.type === 'character'
                    ? `/characters/${item.ref}`
                    : item.type === 'result'
                      ? `/films/${item.ref}`
                      : `/teams/${item.ref}`;
                return (
                  <div className="timeline-item" key={`${item.type}-${item.ref}-${index}`}>
                    <span className="timeline-dot" />
                    <div>
                      <div className="small">{meta.text}</div>
                      <Link to={link} className="tiny" style={{ color: 'var(--cyan)' }}>
                        {item.ref} · {item.title}
                      </Link>
                    </div>
                    <span className="timeline-time">{fmtRelative(item.at)}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <Empty title="Chưa có hoạt động" />
          )}
        </Panel>
      </div>

      <Panel tech>
        <div className="between" style={{ gap: 20 }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: 6 }}>GHI CHÚ VẬN HÀNH</div>
            <h3 style={{ fontSize: '1.15rem' }}>Roleplay diễn ra bên ngoài website</h3>
            <p className="small dim" style={{ marginTop: 6, maxWidth: '70ch' }}>
              GHA không tổ chức viết bài IC trên hệ thống. Website chỉ quản lý hồ sơ, đăng ký hoạt động,
              kết quả, RT và dữ liệu thế giới RETAKE. Mọi bài Roleplay được thực hiện trên Facebook hoặc
              Messenger và được ban điều hành xác nhận thủ công.
            </p>
          </div>
          <div className="row-wrap">
            <Link to="/films" className="btn btn-sm"><Clapperboard size={14} /> Phim</Link>
            <Link to="/events" className="btn btn-sm"><Sparkles size={14} /> Sự kiện</Link>
            <Link to="/characters" className="btn btn-sm"><Users size={14} /> Diễn viên</Link>
          </div>
        </div>
      </Panel>
    </div>
  );
}
