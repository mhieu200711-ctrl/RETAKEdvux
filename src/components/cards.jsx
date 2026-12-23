import { Link } from 'react-router-dom';
import { CalendarClock, Clock, Crosshair, Shield, Sparkles, Users } from 'lucide-react';
import {
  DIFFICULTY,
  FILM_STATUS,
  MISSION_STATUS,
  TEAM_STATUS,
  fmtRelative,
  fmtNum,
} from '../lib/format.js';
import { Badge, Meter, SampleBadge, SmartImage, StatusBadge } from './ui.jsx';

export function FilmCard({ film }) {
  return (
    <Link to={`/films/${film.code}`} className="card">
      <div className="poster">
        <SmartImage src={film.poster_url} alt={film.title} label={film.code} />
        <div className="poster-badges">
          <StatusBadge map={FILM_STATUS} value={film.status} />
          <SampleBadge value={film.is_sample} />
        </div>
        <span className="poster-diff">{film.difficulty || '—'}</span>
      </div>
      <div className="card-body">
        <span className="code-chip" style={{ alignSelf: 'flex-start' }}>{film.code}</span>
        <h3 className="card-title">{film.title}</h3>
        <div className="card-meta">
          <span><Crosshair size={13} />{film.genre || 'Chưa phân loại'}</span>
          <span><Users size={13} />{film.participants ?? 0}/{film.max_players ?? '—'}</span>
          <span><Clock size={13} />{film.duration_minutes ? `${film.duration_minutes} phút` : '—'}</span>
        </div>
        <div className="card-foot">
          <span>{film.registration_closes_at ? `Đóng đăng ký ${fmtRelative(film.registration_closes_at)}` : 'Chưa đặt lịch'}</span>
          <span className="mono tiny" style={{ color: 'var(--cyan)' }}>CHI TIẾT →</span>
        </div>
      </div>
    </Link>
  );
}

export function MissionCard({ item }) {
  const isEvent = item.kind === 'event';
  return (
    <Link to={`/missions/${item.id}`} className="card">
      <div className="poster" style={{ aspectRatio: '16 / 10' }}>
        <SmartImage src={item.image_url} alt={item.title} label={item.code} />
        <div className="poster-badges">
          <Badge tone={isEvent ? 'violet' : 'info'}>
            {isEvent ? <Sparkles size={12} /> : <Crosshair size={12} />}
            {isEvent ? 'Sự kiện' : 'Nhiệm vụ'}
          </Badge>
          <StatusBadge map={MISSION_STATUS} value={item.status} />
        </div>
      </div>
      <div className="card-body">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="code-chip">{item.code}</span>
          <SampleBadge value={item.is_sample} />
        </div>
        <h3 className="card-title">{item.title}</h3>
        <p className="small dim" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {item.summary || 'Chưa có mô tả.'}
        </p>
        <div className="card-meta">
          <span><CalendarClock size={13} />{item.ends_at ? `Hạn ${fmtRelative(item.ends_at)}` : 'Chưa đặt hạn'}</span>
          <span><Users size={13} />{item.participants ?? 0}{item.max_participants ? `/${item.max_participants}` : ''}</span>
        </div>
        <div className="card-foot">
          <span>{item.mode === 'group' ? 'Hình thức nhóm' : 'Cá nhân'}</span>
          <span className="mono tiny" style={{ color: 'var(--cyan)' }}>+{fmtNum(item.reward_rt)} RT</span>
        </div>
      </div>
    </Link>
  );
}

export function TeamCard({ team }) {
  return (
    <Link to={`/teams/${team.code}`} className="card">
      <div className="poster" style={{ aspectRatio: '16 / 9' }}>
        <SmartImage src={team.cover_url || team.emblem_url} alt={team.name} label={team.code} />
        <div className="poster-badges">
          <StatusBadge map={TEAM_STATUS} value={team.status} />
          <SampleBadge value={team.is_sample} />
        </div>
      </div>
      <div className="card-body">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="code-chip">{team.code}</span>
          <Badge tone={team.kind === 'official' ? 'violet' : 'muted'}>
            <Shield size={12} />
            {team.kind === 'official' ? 'Chính thức' : 'Thông thường'}
          </Badge>
        </div>
        <h3 className="card-title">{team.name}</h3>
        <p className="small dim" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {team.purpose || 'Chưa có mục đích hoạt động.'}
        </p>
        <div className="card-foot">
          <span>{team.members ?? 0} thành viên</span>
          <span className="tiny dim">Đội trưởng: {team.captain_name || '—'}</span>
        </div>
      </div>
    </Link>
  );
}

export function PersonCard({ character, teamName }) {
  const total = (character.phy || 0) + (character.intel || 0) + (character.luck || 0);
  return (
    <Link to={`/characters/${character.code}`} className="thumb-card">
      <div className="thumb-media">
        <SmartImage src={character.avatar_url} alt={character.name} label={character.code} />
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
          <span className="code-chip">{character.code}</span>
          <span className="mono tiny muted">{total} điểm</span>
        </div>
        <div style={{ fontWeight: 700, marginTop: 4 }}>{character.name}</div>
        <div className="tiny dim">{teamName || 'Chưa tham gia đoàn đội'}</div>
        <div style={{ marginTop: 8 }}>
          <Meter label="Thể chất" value={character.phy} max={60} />
        </div>
      </div>
    </Link>
  );
}

export function DifficultyTag({ value }) {
  if (!value) return <Badge tone="muted">Chưa xếp</Badge>;
  return (
    <Badge tone={['S', 'X'].includes(value) ? 'danger' : value === 'A' ? 'warn' : 'info'}>
      {value} · {DIFFICULTY[value] || 'Không rõ'}
    </Badge>
  );
}
