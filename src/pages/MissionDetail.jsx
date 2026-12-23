import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, Crosshair, Settings2, Sparkles, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { isAdmin, useAuth } from '../lib/auth.jsx';
import {
  Alert,
  Avatar,
  Badge,
  DataList,
  Empty,
  ExternalLinks,
  Field,
  Loader,
  Panel,
  SampleBadge,
  SmartImage,
  StatusBadge,
  useToast,
} from '../components/ui.jsx';
import {
  MISSION_STATUS,
  REGISTRATION_STATUS,
  fmtDateTime,
  fmtNum,
  fmtRelative,
} from '../lib/format.js';

export default function MissionDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [characters, setCharacters] = useState([]);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      api
        .get(`/missions/${id}`)
        .then((payload) => {
          setData(payload);
          if (payload.my_character) setSelected(String(payload.my_character.id));
        })
        .catch((err) => setError(err.message)),
    [id]
  );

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
  if (!data) return <Loader label="ĐANG TẢI HỒ SƠ HOẠT ĐỘNG" />;

  const { mission, participants, my_registration: registration } = data;
  const isEvent = mission.kind === 'event';
  const approved = characters.filter((item) => item.status === 'approved');
  const open = mission.status === 'open';

  const register = async () => {
    setBusy(true);
    try {
      await api.post(`/missions/${mission.id}/register`, { character_id: Number(selected) });
      toast.success('Đã gửi đăng ký hoạt động.');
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
      await api.del(`/missions/${mission.id}/register`);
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
      <Link to={isEvent ? '/events' : '/missions'} className="row small" style={{ color: 'var(--text-dim)' }}>
        <ArrowLeft size={14} /> {isEvent ? 'Danh sách sự kiện' : 'Bảng nhiệm vụ'}
      </Link>

      <div className="split">
        <div className="stack">
          <Panel flush>
            <div style={{ position: 'relative', height: 220, overflow: 'hidden' }}>
              <SmartImage src={mission.image_url} alt={mission.title} label={mission.code} />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(180deg, rgba(4,8,15,.25), rgba(4,8,15,.95))',
                }}
              />
              <div style={{ position: 'absolute', left: 22, right: 22, bottom: 18 }}>
                <div className="row-wrap" style={{ marginBottom: 8 }}>
                  <Badge tone={isEvent ? 'violet' : 'info'}>
                    {isEvent ? <Sparkles size={12} /> : <Crosshair size={12} />}
                    {isEvent ? 'Sự kiện' : 'Nhiệm vụ'}
                  </Badge>
                  <span className="code-chip">{mission.code}</span>
                  <StatusBadge map={MISSION_STATUS} value={mission.status} />
                  <SampleBadge value={mission.is_sample} />
                </div>
                <h1 className="detail-title" style={{ margin: 0 }}>{mission.title}</h1>
              </div>
            </div>
            <div className="panel-body stack">
              <p className="prose">{mission.content || mission.summary || 'Chưa có nội dung.'}</p>
              {mission.links?.length > 0 && <ExternalLinks links={mission.links} label="ĐẾN BÀI VIẾT GỐC" />}
            </div>
          </Panel>

          <Panel kicker="YÊU CẦU" title="Điều kiện và tiêu chí hoàn thành">
            <div className="grid-2">
              <div>
                <div className="field-label" style={{ marginBottom: 6 }}>Điều kiện tham gia</div>
                <p className="prose small">{mission.conditions || 'Không có điều kiện bổ sung.'}</p>
              </div>
              <div>
                <div className="field-label" style={{ marginBottom: 6 }}>Yêu cầu hoàn thành</div>
                <p className="prose small">{mission.requirements || 'Ban điều hành xác nhận thủ công.'}</p>
              </div>
            </div>
          </Panel>

          <Panel kicker="DANH SÁCH" title={`Người tham gia (${participants.length})`}>
            {participants.length ? (
              <div className="people-grid">
                {participants.map((person) => (
                  <Link key={person.registration_id} to={`/characters/${person.code}`} className="person">
                    <Avatar src={person.avatar_url} name={person.name} size="sm" />
                    <div style={{ minWidth: 0 }}>
                      <div className="person-name">{person.name}</div>
                      <div className="person-sub">
                        {person.code} · {person.completed ? 'HOÀN THÀNH' : REGISTRATION_STATUS[person.status]?.label}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty title="Chưa có người tham gia" icon={<Users />} />
            )}
          </Panel>
        </div>

        <aside className="side-stack">
          <Panel kicker="ĐĂNG KÝ" title="Tham gia hoạt động">
            {registration ? (
              <div className="stack-sm">
                <div className="between">
                  <span className="small dim">Trạng thái</span>
                  <StatusBadge map={REGISTRATION_STATUS} value={registration.completed ? 'completed' : registration.status} />
                </div>
                {(registration.status === 'pending' || registration.status === 'approved') && (
                  <button type="button" className="btn btn-sm btn-danger btn-block" onClick={cancel} disabled={busy}>
                    Hủy đăng ký
                  </button>
                )}
              </div>
            ) : !user ? (
              <div className="stack-sm">
                <Alert tone="warn">Đăng nhập để đăng ký hoạt động.</Alert>
                <Link to="/login" className="btn btn-primary btn-block">Đăng nhập</Link>
              </div>
            ) : !open ? (
              <Alert tone="warn">Hoạt động hiện không mở đăng ký.</Alert>
            ) : approved.length === 0 ? (
              <div className="stack-sm">
                <Alert tone="warn">Bạn chưa có hồ sơ OC đã duyệt.</Alert>
                <Link to="/account/character/new" className="btn btn-primary btn-block">Tạo hồ sơ OC</Link>
              </div>
            ) : (
              <div className="stack-sm">
                <Field label="Chọn hồ sơ OC">
                  <select className="select" value={selected} onChange={(event) => setSelected(event.target.value)}>
                    {approved.map((item) => (
                      <option key={item.id} value={item.id}>{item.code} — {item.name}</option>
                    ))}
                  </select>
                </Field>
                <button type="button" className="btn btn-primary btn-block" onClick={register} disabled={busy}>
                  {busy ? 'ĐANG GỬI…' : 'GỬI ĐĂNG KÝ'}
                </button>
              </div>
            )}
          </Panel>

          <Panel kicker="THÔNG TIN" title="Chi tiết hoạt động">
            <DataList
              items={[
                { label: 'Mã', value: mission.code },
                { label: 'Hình thức', value: mission.mode === 'group' ? 'Nhóm' : 'Cá nhân' },
                { label: 'Thưởng', value: `${fmtNum(mission.reward_rt)} RT` },
                { label: 'Số người', value: mission.max_participants ? `Tối đa ${mission.max_participants}` : 'Không giới hạn' },
                { label: 'Bắt đầu', value: mission.starts_at ? fmtDateTime(mission.starts_at) : 'Chưa đặt' },
                { label: 'Kết thúc', value: mission.ends_at ? fmtDateTime(mission.ends_at) : 'Chưa đặt' },
              ]}
            />
            {mission.ends_at && open && (
              <div style={{ marginTop: 12 }}>
                <Alert tone="warn">
                  <CalendarClock size={14} style={{ display: 'inline', marginRight: 6 }} />
                  Hạn chót {fmtRelative(mission.ends_at)}.
                </Alert>
              </div>
            )}
          </Panel>

          {isAdmin(user) && (
            <Panel kicker="QUẢN TRỊ" title="Điều hành hoạt động">
              <Link to={`/admin?tab=missions`} className="btn btn-sm btn-block">
                <Settings2 size={14} /> Mở bảng nhiệm vụ
              </Link>
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}
