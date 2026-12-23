import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { Empty, Field, Loader, Meter, SectionHead, SmartImage } from '../components/ui.jsx';
import { fmtDate } from '../lib/format.js';

export default function Characters() {
  const [rows, setRows] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setRows(null);
    api
      .get('/characters', { q, page })
      .then((data) => {
        if (!active) return;
        setRows(data.rows);
        setTotal(data.total);
        setPageSize(data.pageSize);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [q, page]);

  const pages = Math.max(1, Math.ceil(total / (pageSize || 24)));

  return (
    <div className="stack">
      <SectionHead
        kicker="DANH BẠ DIỄN VIÊN"
        title="Hồ sơ diễn viên"
        desc="Danh sách hồ sơ OC đã được duyệt và ở chế độ công khai hoặc dành cho thành viên."
        actions={
          <Field label="Tìm kiếm" className="search-field">
            <div className="search-box">
              <Search size={15} />
              <input
                className="input"
                value={q}
                onChange={(event) => {
                  setPage(1);
                  setQ(event.target.value);
                }}
                placeholder="Tên nhân vật hoặc mã OC…"
              />
            </div>
          </Field>
        }
      />

      {error && <div className="alert alert--danger">{error}</div>}
      {!rows ? (
        <Loader />
      ) : rows.length ? (
        <>
          <div className="grid-cards">
            {rows.map((character) => (
              <Link key={character.id} to={`/characters/${character.code}`} className="card">
                <div className="poster">
                  <SmartImage src={character.avatar_url} alt={character.name} label={character.code} />
                  <div className="poster-badges">
                    <span className="code-chip">{character.code}</span>
                  </div>
                </div>
                <div className="card-body">
                  <h3 className="card-title">{character.name}</h3>
                  <div className="card-meta">
                    <span>{character.gender || '—'}</span>
                    <span>{character.team_name || 'Chưa có đoàn đội'}</span>
                  </div>
                  <div className="stack-sm" style={{ gap: 6 }}>
                    <Meter label="Thể chất" value={character.phy} max={100} />
                    <Meter label="Trí tuệ" value={character.intel} max={100} tone="violet" />
                  </div>
                  <div className="card-foot">
                    <span>{character.film_count} phim · {character.mission_count} nhiệm vụ</span>
                    <span className="tiny muted">{fmtDate(character.created_at)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
          <div className="between">
            <span className="small muted">{total} hồ sơ · trang {page}/{pages}</span>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn btn-sm btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Trước</button>
              <button type="button" className="btn btn-sm btn-ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Sau →</button>
            </div>
          </div>
        </>
      ) : (
        <Empty title="Không tìm thấy hồ sơ" desc="Thử từ khóa khác." icon={<Users />} />
      )}
    </div>
  );
}
