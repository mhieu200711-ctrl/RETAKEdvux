import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Crosshair,
  ExternalLink,
  Facebook,
  Film,
  Pencil,
  Shield,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import ActorCard from '../components/ActorCard.jsx';
import {
  Alert,
  Avatar,
  Badge,
  Empty,
  Loader,
  Meter,
  Panel,
  SampleBadge,
  SmartImage,
  StatusBadge,
} from '../components/ui.jsx';
import {
  CHARACTER_STATUS,
  ENDING,
  fmtDate,
  fmtNum,
  gradeTone,
} from '../lib/format.js';

export default function CharacterProfile() {
  const { code } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    api
      .get(`/characters/${code}`)
      .then(setData)
      .catch((err) => setError({ message: err.message, status: err.status }));
  }, [code, user?.id]);

  if (error) {
    if (error.status === 401) {
      return (
        <div className="stack">
          <Alert tone="warn">Hồ sơ này chỉ dành cho thành viên GHA. Vui lòng đăng nhập.</Alert>
          <Link to="/login" className="btn btn-primary" style={{ width: 'fit-content' }}>Đăng nhập</Link>
        </div>
      );
    }
    if (error.status === 403) {
      return (
        <div className="stack">
          <Alert tone="warn">{error.message}</Alert>
          <Link to="/characters" className="btn btn-ghost" style={{ width: 'fit-content' }}>← Danh bạ diễn viên</Link>
        </div>
      );
    }
    return <Alert tone="danger">{error.message}</Alert>;
  }
  if (!data) return <Loader label="ĐANG MỞ HỒ SƠ NHẬN DẠNG" />;

  const { character, owner, team, films, missions, achievements, items, abilities, privileged } = data;
  const total = (character.phy || 0) + (character.intel || 0) + (character.luck || 0);
  const isOwner = user && user.id === character.user_id;

  return (
    <div className="stack">
      <Link to="/characters" className="row small" style={{ color: 'var(--text-dim)' }}>
        <ArrowLeft size={14} /> Danh bạ diễn viên
      </Link>

      <div className="profile-cover">
        <SmartImage src={character.cover_url} alt={character.name} label="RETAKE // HỒ SƠ MẬT" />
      </div>

      <div className="profile-head" style={{ marginTop: -80 }}>
        <Avatar src={character.avatar_url} name={character.name} size="xl" />
        <div style={{ flex: 1, minWidth: 240, paddingBottom: 4 }}>
          <div className="row-wrap" style={{ marginBottom: 6 }}>
            <span className="code-chip">{character.code}</span>
            <StatusBadge map={CHARACTER_STATUS} value={character.status} />
            <Badge tone={character.privacy === 'public' ? 'info' : character.privacy === 'private' ? 'danger' : 'muted'}>
              {character.privacy === 'public' ? 'Công khai' : character.privacy === 'private' ? 'Riêng tư' : 'Chỉ thành viên'}
            </Badge>
            <SampleBadge value={character.is_sample} />
          </div>
          <h1 className="profile-name">{character.name}</h1>
          <div className="profile-meta">
            <span>{character.age != null ? `${character.age} tuổi` : 'Chưa rõ tuổi'}</span>
            <span>{character.gender || 'Chưa xác định'}</span>
            <span>Sinh {character.birthday || '—'}</span>
            {team && (
              <Link to={`/teams/${team.code}`} className="row" style={{ gap: 5 }}>
                <Shield size={13} /> {team.name}
              </Link>
            )}
          </div>
          <div className="row-wrap" style={{ marginTop: 14 }}>
            {character.fb_url && (
              <a className="btn btn-sm" href={character.fb_url} target="_blank" rel="noreferrer noopener">
                <Facebook size={14} /> XEM HỒ SƠ FACEBOOK <ExternalLink size={12} />
              </a>
            )}
            {isOwner && (
              <Link to="/account/character" className="btn btn-sm btn-ghost">
                <Pencil size={14} /> Chỉnh sửa hồ sơ
              </Link>
            )}
          </div>
        </div>
      </div>

      {character.review_note && privileged && (
        <Alert tone="warn">Ghi chú duyệt: {character.review_note}</Alert>
      )}

      <div className="split">
        <div className="stack">
          <Panel kicker="TIỂU SỬ" title="Hồ sơ nhân vật">
            <p className="prose">{character.bio || 'Chưa có tiểu sử.'}</p>
            <div className="divider" style={{ margin: '16px 0' }} />
            <div className="grid-2">
              <div>
                <div className="field-label" style={{ marginBottom: 6 }}>Chủ tài khoản</div>
                <div className="row">
                  <Avatar src={owner?.avatar_url} name={owner?.display_name} size="sm" />
                  <div>
                    <div style={{ fontWeight: 600 }}>{owner?.display_name || '—'}</div>
                    <div className="mono tiny muted">{owner?.code}</div>
                  </div>
                </div>
              </div>
              <div>
                <div className="field-label" style={{ marginBottom: 6 }}>Tham gia hệ thống</div>
                <div className="small dim">{fmtDate(character.created_at)}</div>
                <div className="small dim">{character.approved_at ? `Duyệt ${fmtDate(character.approved_at)}` : 'Chưa duyệt'}</div>
              </div>
            </div>
          </Panel>

          <Panel kicker="PHIM ĐÃ THAM GIA" title={`Danh sách phim (${films.length})`} flush>
            {films.length ? (
              <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Phim</th>
                      <th>Ending</th>
                      <th className="num">Điểm</th>
                      <th>Xếp loại</th>
                      <th className="num">Thưởng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {films.map((film, index) => (
                      <tr key={`${film.code}-${index}`}>
                        <td>
                          <Link to={`/films/${film.code}`}><strong>{film.title}</strong></Link>
                          <div className="mono tiny muted">{film.code}</div>
                        </td>
                        <td>{film.ending ? <Badge tone={ENDING[film.ending]?.tone || 'muted'}>{ENDING[film.ending]?.label}</Badge> : <span className="muted tiny">Chưa có kết quả</span>}</td>
                        <td className="num">{film.total_score != null ? `${film.total_score}/100` : '—'}</td>
                        <td>{film.grade ? <Badge tone={gradeTone(film.grade)}>{film.grade}</Badge> : '—'}</td>
                        <td className="num">{film.reward_rt ? `+${fmtNum(film.reward_rt)}` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="panel-body"><Empty title="Chưa tham gia phim nào" icon={<Film />} /></div>
            )}
          </Panel>

          <Panel kicker="HOẠT ĐỘNG" title={`Nhiệm vụ và sự kiện (${missions.length})`}>
            {missions.length ? (
              <div className="stack-sm">
                {missions.map((mission) => (
                  <Link key={mission.id} to={`/missions/${mission.id}`} className="thumb-card">
                    <div className="thumb-media" style={{ width: 56, height: 56 }}>
                      <SmartImage src={mission.image_url} alt={mission.title} label={mission.code} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="row" style={{ gap: 8 }}>
                        <span className="mono tiny muted">{mission.code}</span>
                        {mission.completed ? <Badge tone="ok">HOÀN THÀNH</Badge> : <Badge tone="muted">ĐÃ ĐĂNG KÝ</Badge>}
                      </div>
                      <div style={{ fontWeight: 600 }}>{mission.title}</div>
                    </div>
                    <span className="mono tiny" style={{ color: 'var(--cyan)' }}>+{fmtNum(mission.reward_rt)} RT</span>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty title="Chưa tham gia nhiệm vụ nào" icon={<Crosshair />} />
            )}
          </Panel>

          <div className="grid-2">
            <Panel kicker="SỞ HỮU" title={`Vật phẩm (${items.length})`}>
              {items.length ? (
                <div className="stack-sm">
                  {items.map((item) => (
                    <div key={item.code} className="row" style={{ gap: 10 }}>
                      <div className="thumb-media" style={{ width: 42, height: 42 }}>
                        <SmartImage src={item.image_url} alt={item.name} label={item.code.slice(-2)} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{item.name}</div>
                        <div className="mono tiny muted">{item.code} · {item.total} điểm</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty title="Chưa sở hữu vật phẩm" />
              )}
            </Panel>
            <Panel kicker="SỞ HỮU" title={`Dị năng (${abilities.length})`}>
              {abilities.length ? (
                <div className="stack-sm">
                  {abilities.map((ability) => (
                    <div key={ability.code} className="row" style={{ gap: 10 }}>
                      <div className="thumb-media" style={{ width: 42, height: 42 }}>
                        <SmartImage src={ability.image_url} alt={ability.name} label={<Wand2 size={14} />} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{ability.name}</div>
                        <div className="mono tiny muted">{ability.code} · {ability.total} điểm</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty title="Chưa sở hữu dị năng" />
              )}
            </Panel>
          </div>
        </div>

        <aside className="side-stack">
          <Panel kicker="CHỈ SỐ NHÂN VẬT" title={`Tổng ${total} điểm`}>
            <div className="stack-sm">
              <Meter label="Thể chất" value={character.phy} max={100} />
              <Meter label="Trí tuệ" value={character.intel} max={100} tone="violet" />
              <Meter label="May mắn" value={character.luck} max={100} tone="warn" />
            </div>
            <p className="tiny muted" style={{ marginTop: 12 }}>
              Chỉ số khởi đầu được hệ thống phân bổ ngẫu nhiên, tổng 100 điểm. Chỉ số chỉ thay đổi qua quản trị có ghi nhận.
            </p>
          </Panel>

          <Panel kicker="THÀNH TÍCH" title={`Danh hiệu (${achievements.length})`}>
            {achievements.length ? (
              <div className="stack-sm">
                {achievements.map((item) => (
                  <div key={`${item.code}-${item.created_at}`} className="row" style={{ gap: 10 }}>
                    <span style={{ fontSize: '1.3rem' }}>{item.icon || '🏅'}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{item.name}</div>
                      <div className="tiny dim">{item.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="Chưa có thành tích" icon={<Award />} />
            )}
          </Panel>

          {character.status === 'approved' && (
            <Panel kicker="THẺ DIỄN VIÊN" title="Actor identification">
              <ActorCard character={character} teamName={team?.name} />
            </Panel>
          )}

          <Panel kicker="GHI CHÚ" title="Nguyên tắc hồ sơ">
            <p className="tiny dim">
              <Sparkles size={12} style={{ display: 'inline', marginRight: 4 }} />
              Hồ sơ chỉ hiển thị theo phạm vi riêng tư đã chọn. Email, thông tin đăng nhập và nhật ký quản trị không bao giờ
              hiển thị công khai.
            </p>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
