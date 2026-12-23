import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  Clock,
  Crosshair,
  Hourglass,
  Layers,
  Settings2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth, isAdmin } from '../lib/auth.jsx';
import {
  Alert,
  Avatar,
  Badge,
  DataList,
  Empty,
  ExternalLinks,
  Field,
  Loader,
  Meter,
  Panel,
  SampleBadge,
  SectionHead,
  SmartImage,
  StatusBadge,
  useToast,
} from '../components/ui.jsx';
import { DifficultyTag } from '../components/cards.jsx';
import {
  CHARACTER_STATUS,
  ENDING,
  FILM_STATUS,
  REGISTRATION_STATUS,
  fmtDate,
  fmtDateTime,
  fmtNum,
  fmtRelative,
  gradeTone,
} from '../lib/format.js';

export default function FilmDetail() {
  const { code } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [characters, setCharacters] = useState([]);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    return api
      .get(`/films/${code}`)
      .then((payload) => {
        setData(payload);
        if (payload.my_character) setSelected(String(payload.my_character.id));
      })
      .catch((err) => setError(err.message));
  }, [code]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  useEffect(() => {
    if (!user) return;
    api
      .get('/me/characters')
      .then((payload) => {
        setCharacters(payload.rows);
        const approved = payload.rows.find((item) => item.status === 'approved');
        if (approved) setSelected((current) => current || String(approved.id));
      })
      .catch(() => setCharacters([]));
  }, [user]);

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loader label="ĐANG TẢI HỒ SƠ PHIM" />;

  const { film, participants, results, ng_runs: ngRuns, my_registration: registration } = data;
  const approvedCharacters = characters.filter((item) => item.status === 'approved');
  const openForRegistration = film.status === 'open';
  const rewards = film.rewards || {};

  const register = async () => {
    setBusy(true);
    try {
      await api.post(`/films/${film.id}/register`, { character_id: Number(selected) });
      toast.success('Đã gửi đăng ký. Vui lòng chờ duyệt.');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      await api.del(`/films/${film.id}/register`);
      toast.success('Đã hủy đăng ký.');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <Link to="/films" className="row small" style={{ color: 'var(--text-dim)' }}>
        <ArrowLeft size={14} /> Danh sách phim
      </Link>

      <section className="detail-hero">
        <SmartImage src={film.poster_url} alt={film.title} label={film.code} />
        <div className="detail-hero-content">
          <div className="row-wrap">
            <span className="code-chip">{film.code}</span>
            <StatusBadge map={FILM_STATUS} value={film.status} />
            <SampleBadge value={film.is_sample} />
            <DifficultyTag value={film.difficulty} />
          </div>
          <h1 className="detail-title">{film.title}</h1>
          <div className="row-wrap small dim">
            <span className="row" style={{ gap: 6 }}><Crosshair size={14} /> {film.genre || 'Chưa phân loại'}</span>
            <span className="row" style={{ gap: 6 }}><Users size={14} /> {film.min_players}–{film.max_players} người</span>
            <span className="row" style={{ gap: 6 }}><Clock size={14} /> {film.duration_minutes ? `${film.duration_minutes} phút` : 'Chưa đặt'}</span>
            <span className="row" style={{ gap: 6 }}><CalendarClock size={14} /> {film.starts_at ? fmtDateTime(film.starts_at) : 'Chưa lên lịch'}</span>
          </div>
        </div>
      </section>

      <div className="split">
        <div className="stack">
          <Panel kicker="BỐI CẢNH CÔNG KHAI" title="Giới thiệu phim">
            <p className="prose">{film.synopsis || 'Ban điều hành chưa công bố giới thiệu cho phim này.'}</p>
            {film.links?.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <ExternalLinks links={film.links} label="ĐẾN BÀI VIẾT GỐC" />
              </div>
            )}
          </Panel>

          <Panel kicker="ĐIỀU KIỆN THAM GIA" title="Quy định tuyển chọn">
            <p className="prose">{film.conditions || 'Không có điều kiện bổ sung.'}</p>
            {film.hidden_rules && (
              <div style={{ marginTop: 16 }}>
                <Alert tone="warn">
                  <strong>Quy tắc ẩn (chỉ quản trị thấy):</strong> {film.hidden_rules}
                </Alert>
              </div>
            )}
          </Panel>

          <Panel kicker="DANH SÁCH DIỄN VIÊN" title={`Người tham gia (${participants.length})`}>
            {participants.length ? (
              <div className="people-grid">
                {participants.map((person) => (
                  <Link key={person.registration_id} to={`/characters/${person.code}`} className="person">
                    <Avatar src={person.avatar_url} name={person.name} size="sm" />
                    <div style={{ minWidth: 0 }}>
                      <div className="person-name">{person.name}</div>
                      <div className="person-sub">
                        {person.code} · {person.registration_status === 'pending' ? 'CHỜ DUYỆT' : 'ĐÃ DUYỆT'}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty title="Chưa có diễn viên" desc="Danh sách sẽ cập nhật khi đăng ký được duyệt." icon={<Users />} />
            )}
          </Panel>

          {results.length > 0 && (
            <Panel kicker="KẾT QUẢ PHIM" title="Kết quả và điểm hoàn thành" flush>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Diễn viên</th>
                      <th>Ending</th>
                      <th className="num">Điểm</th>
                      <th>Xếp loại</th>
                      <th className="num">Thưởng</th>
                      <th>Ngày</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <strong>{row.character_name}</strong>
                          <div className="mono tiny muted">{row.character_code}</div>
                        </td>
                        <td><Badge tone={ENDING[row.ending]?.tone || 'muted'}>{ENDING[row.ending]?.label || '—'}</Badge></td>
                        <td className="num">{row.total_score}/100</td>
                        <td><Badge tone={gradeTone(row.grade)}>{row.grade}</Badge></td>
                        <td className="num">+{fmtNum(row.reward_rt)} RT</td>
                        <td className="mono tiny">{fmtDate(row.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {ngRuns.length > 0 && (
            <Panel kicker="KHỞI CHẠY LẠI" title={`Lịch sử NG (${ngRuns.length} lượt)`}>
              <div className="timeline">
                {ngRuns.map((run) => (
                  <div className="timeline-item" key={run.id}>
                    <span className="timeline-dot" />
                    <div>
                      <div style={{ fontWeight: 600 }}>Lượt #{run.run_number}</div>
                      <div className="small dim">{run.reason}</div>
                      <div className="mono tiny muted">Bắt đầu {fmtDateTime(run.started_at)}</div>
                    </div>
                    <span className="timeline-time">
                      <Badge tone={run.status === 'active' ? 'info' : run.status === 'finished' ? 'ok' : 'muted'}>
                        {run.status === 'active' ? 'ĐANG DIỄN RA' : run.status === 'finished' ? 'ĐÃ KẾT THÚC' : 'ĐÃ HỦY'}
                      </Badge>
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>

        <aside className="side-stack">
          <Panel kicker="ĐĂNG KÝ" title="Trạng thái tham gia">
            {registration ? (
              <div className="stack-sm">
                <div className="between">
                  <span className="small dim">Hồ sơ</span>
                  <strong>{registration.character_name}</strong>
                </div>
                <div className="between">
                  <span className="small dim">Trạng thái</span>
                  <StatusBadge map={REGISTRATION_STATUS} value={registration.status} />
                </div>
                {(registration.status === 'pending' || registration.status === 'approved') && (
                  <button type="button" className="btn btn-sm btn-danger btn-block" onClick={cancel} disabled={busy}>
                    Hủy đăng ký
                  </button>
                )}
                {registration.status === 'approved' && (
                  <Alert tone="ok">Bạn đã được duyệt vào phim. Theo dõi thông báo cho lịch diễn ra.</Alert>
                )}
              </div>
            ) : !user ? (
              <div className="stack-sm">
                <Alert tone="warn">Bạn cần đăng nhập để đăng ký phim.</Alert>
                <Link to="/login" className="btn btn-primary btn-block">Đăng nhập</Link>
              </div>
            ) : !openForRegistration ? (
              <Alert tone="warn">Phim hiện không mở đăng ký.</Alert>
            ) : approvedCharacters.length === 0 ? (
              <div className="stack-sm">
                <Alert tone="warn">Bạn chưa có hồ sơ OC đã được duyệt.</Alert>
                <Link to="/account/character/new" className="btn btn-primary btn-block">Tạo hồ sơ OC</Link>
              </div>
            ) : (
              <div className="stack-sm">
                <Field label="Chọn hồ sơ OC">
                  <select className="select" value={selected} onChange={(event) => setSelected(event.target.value)}>
                    {approvedCharacters.map((item) => (
                      <option key={item.id} value={item.id}>{item.code} — {item.name}</option>
                    ))}
                  </select>
                </Field>
                <button type="button" className="btn btn-primary btn-block" onClick={register} disabled={busy || !selected}>
                  {busy ? 'ĐANG GỬI…' : 'GỬI ĐĂNG KÝ'}
                </button>
                <p className="tiny muted">Đăng ký cần ban điều hành duyệt. Hồ sơ chưa duyệt không thể tham gia.</p>
              </div>
            )}
          </Panel>

          <Panel kicker="LỊCH TRÌNH" title="Mốc thời gian">
            <DataList
              items={[
                { label: 'Mở đăng ký', value: film.registration_opens_at ? fmtDateTime(film.registration_opens_at) : 'Chưa đặt' },
                { label: 'Đóng đăng ký', value: film.registration_closes_at ? fmtDateTime(film.registration_closes_at) : 'Chưa đặt' },
                { label: 'Bắt đầu', value: film.starts_at ? fmtDateTime(film.starts_at) : 'Chưa đặt' },
                { label: 'Kết thúc', value: film.ends_at ? fmtDateTime(film.ends_at) : 'Chưa đặt' },
                { label: 'Thời lượng', value: film.duration_minutes ? `${film.duration_minutes} phút` : 'Chưa đặt' },
                { label: 'Số người', value: `${film.min_players}–${film.max_players}` },
                { label: 'Đã duyệt', value: `${participants.filter((p) => p.registration_status === 'approved').length}/${film.max_players}` },
              ]}
            />
            {film.registration_closes_at && openForRegistration && (
              <div style={{ marginTop: 12 }}>
                <Alert tone="warn">
                  <Hourglass size={14} style={{ display: 'inline', marginRight: 6 }} />
                  Đóng đăng ký {fmtRelative(film.registration_closes_at)}.
                </Alert>
              </div>
            )}
          </Panel>

          <Panel kicker="MỨC THƯỞNG" title="Thưởng theo Ending">
            <div className="reward-grid">
              {['bad', 'normal', 'good', 'hidden'].map((key) => (
                <div key={key} className={`reward${key === 'hidden' ? ' reward--hidden' : ''}`}>
                  <div className="reward-label">{ENDING[key].label}</div>
                  <div className="reward-value">
                    {rewards[key] != null ? `${fmtNum(rewards[key])} RT` : 'Chưa đặt'}
                  </div>
                </div>
              ))}
            </div>
            <p className="tiny muted" style={{ marginTop: 12 }}>
              Mức thưởng do ban điều hành thiết lập trước khi phim mở đăng ký.
            </p>
          </Panel>

          {isAdmin(user) && (
            <Panel kicker="QUẢN TRỊ" title="Công cụ điều hành">
              <div className="stack-sm">
                <Link to={`/admin?tab=films&film=${film.id}`} className="btn btn-sm btn-block">
                  <Settings2 size={14} /> Mở bảng điều khiển phim
                </Link>
                <div className="row-wrap">
                  <Badge tone="info"><Layers size={12} /> {results.length} kết quả</Badge>
                  <Badge tone="violet"><ShieldCheck size={12} /> {ngRuns.length} lượt NG</Badge>
                </div>
              </div>
            </Panel>
          )}

          {results.length > 0 && (
            <Panel kicker="ĐIỂM TRUNG BÌNH" title="Chất lượng hoàn thành">
              <Meter
                label="Điểm trung bình"
                value={Math.round(results.reduce((sum, row) => sum + row.total_score, 0) / results.length)}
                max={100}
              />
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}
