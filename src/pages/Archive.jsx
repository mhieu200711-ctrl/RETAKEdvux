import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive as ArchiveIcon, Clapperboard, Crosshair } from 'lucide-react';
import { api } from '../lib/api.js';
import { Badge, Empty, Loader, Panel, SampleBadge, SectionHead, SmartImage, StatusBadge } from '../components/ui.jsx';
import { ENDING, FILM_STATUS, MISSION_STATUS, fmtDate } from '../lib/format.js';

export default function Archive() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/archive')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert alert--danger">{error}</div>;
  if (!data) return <Loader label="ĐANG MỞ KHO LƯU TRỮ" />;

  return (
    <div className="stack">
      <SectionHead
        kicker="KHO LƯU TRỮ"
        title="Dữ liệu đã kết thúc"
        desc="Phim, nhiệm vụ và sự kiện đã kết thúc vẫn xem được đầy đủ. Không có dữ liệu quan trọng nào bị xóa."
      />

      <Panel kicker="PHIM ĐÃ KẾT THÚC" title={`Kho phim (${data.films.length})`}>
        {data.films.length ? (
          <div className="grid-2">
            {data.films.map((film) => (
              <Link key={film.id} to={`/films/${film.code}`} className="thumb-card">
                <div className="thumb-media">
                  <SmartImage src={film.poster_url} alt={film.title} label={film.code} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="mono tiny muted">{film.code}</span>
                    <StatusBadge map={FILM_STATUS} value={film.status} />
                    <SampleBadge value={film.is_sample} />
                  </div>
                  <div style={{ fontWeight: 700 }}>{film.title}</div>
                  <div className="tiny dim">
                    {film.genre || '—'} · {film.results || 0} kết quả · kết thúc {fmtDate(film.ends_at)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <Empty title="Chưa có phim lưu trữ" icon={<Clapperboard />} />
        )}
      </Panel>

      <Panel kicker="HOẠT ĐỘNG ĐÃ KẾT THÚC" title={`Kho nhiệm vụ (${data.missions.length})`}>
        {data.missions.length ? (
          <div className="grid-2">
            {data.missions.map((mission) => (
              <Link key={mission.id} to={`/missions/${mission.id}`} className="thumb-card">
                <div className="thumb-media">
                  <SmartImage src={mission.image_url} alt={mission.title} label={mission.code} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="mono tiny muted">{mission.code}</span>
                    <Badge tone={mission.kind === 'event' ? 'violet' : 'info'}>
                      {mission.kind === 'event' ? 'Sự kiện' : 'Nhiệm vụ'}
                    </Badge>
                    <StatusBadge map={MISSION_STATUS} value={mission.status} />
                  </div>
                  <div style={{ fontWeight: 700 }}>{mission.title}</div>
                  <div className="tiny dim">{mission.completed || 0} hoàn thành · {fmtDate(mission.ends_at)}</div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <Empty title="Chưa có hoạt động lưu trữ" icon={<ArchiveIcon />} />
        )}
      </Panel>

      <div className="panel" style={{ padding: 16 }}>
        <div className="row-wrap small muted">
          <Crosshair size={14} /> Kết quả Ending: {(data.films || []).filter((film) => film.status === 'finished').length} phim đã hoàn thành ·
          {' '}{Object.values(ENDING).map((ending) => ending.label).join(' · ')}
        </div>
      </div>
    </div>
  );
}
