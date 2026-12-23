import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Crown, Shield, Users } from 'lucide-react';
import { api } from '../lib/api.js';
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
import { TEAM_STATUS, fmtDate } from '../lib/format.js';

export default function TeamDetail() {
  const { code } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    api
      .get(`/teams/${code}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [code]);

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loader label="ĐANG TẢI HỒ SƠ ĐOÀN ĐỘI" />;

  const { team, members, films } = data;
  const captain = members.find((member) => member.id === team.captain_character_id) || members.find((m) => m.role === 'captain');

  return (
    <div className="stack">
      <Link to="/teams" className="row small" style={{ color: 'var(--text-dim)' }}>
        <ArrowLeft size={14} /> Danh sách đoàn đội
      </Link>

      <div className="profile-cover" style={{ height: 240 }}>
        <SmartImage src={team.cover_url || team.emblem_url} alt={team.name} label={team.code} />
      </div>

      <div className="profile-head" style={{ marginTop: -74 }}>
        <div
          className="avatar avatar--xl"
          style={{ borderRadius: 18, background: '#0a1524' }}
        >
          <SmartImage src={team.emblem_url} alt={team.name} label={team.code.slice(-3)} />
        </div>
        <div style={{ flex: 1, minWidth: 220, paddingBottom: 4 }}>
          <div className="row-wrap" style={{ marginBottom: 6 }}>
            <span className="code-chip">{team.code}</span>
            <Badge tone={team.kind === 'official' ? 'violet' : 'muted'}>
              <Shield size={12} /> {team.kind === 'official' ? 'Tổ chức chính thức' : 'Đoàn đội thông thường'}
            </Badge>
            <StatusBadge map={TEAM_STATUS} value={team.status} />
            <SampleBadge value={team.is_sample} />
          </div>
          <h1 className="profile-name">{team.name}</h1>
          <div className="profile-meta">
            <span className="row" style={{ gap: 6 }}><CalendarDays size={14} /> Thành lập {fmtDate(team.founded_at || team.created_at)}</span>
            <span className="row" style={{ gap: 6 }}><Users size={14} /> {members.length} thành viên</span>
            <span className="row" style={{ gap: 6 }}><Crown size={14} /> Đội trưởng {captain?.name || '—'}</span>
          </div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <Panel kicker="MỤC ĐÍCH HOẠT ĐỘNG" title="Tuyên bố của đoàn đội">
            <p className="prose">{team.purpose || 'Đoàn đội chưa công bố mục đích hoạt động.'}</p>
            {team.review_note && (
              <div style={{ marginTop: 12 }}>
                <Alert tone="warn">Ghi chú duyệt: {team.review_note}</Alert>
              </div>
            )}
          </Panel>

          <Panel kicker="THÀNH VIÊN" title={`Danh sách thành viên (${members.length})`}>
            {members.length ? (
              <div className="grid-2">
                {members.map((member) => (
                  <Link key={member.id} to={`/characters/${member.code}`} className="person">
                    <Avatar src={member.avatar_url} name={member.name} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="row" style={{ gap: 6 }}>
                        <span className="person-name">{member.name}</span>
                        {member.role === 'captain' && <Badge tone="violet">ĐỘI TRƯỞNG</Badge>}
                      </div>
                      <div className="person-sub">{member.code} · {member.gender || '—'}</div>
                      <div style={{ marginTop: 6 }}>
                        <Meter label="Thể chất" value={member.phy} max={100} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty title="Chưa có thành viên" icon={<Users />} />
            )}
          </Panel>
        </div>

        <aside className="side-stack">
          <Panel kicker="PHIM ĐÃ THAM GIA" title="Hoạt động gần đây">
            {films.length ? (
              <div className="stack-sm">
                {films.map((film) => (
                  <Link key={film.code} to={`/films/${film.code}`} className="thumb-card">
                    <div className="thumb-media" style={{ width: 56, height: 74 }}>
                      <SmartImage src={film.poster_url} alt={film.title} label={film.code} />
                    </div>
                    <div>
                      <div className="mono tiny muted">{film.code}</div>
                      <div style={{ fontWeight: 600 }}>{film.title}</div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty title="Chưa tham gia phim nào" />
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
