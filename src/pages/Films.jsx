import { useEffect, useState } from 'react';
import { Clapperboard, Filter, Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { FilmCard } from '../components/cards.jsx';
import { Empty, Field, Loader, SectionHead } from '../components/ui.jsx';
import { DIFFICULTY, FILM_STATUS } from '../lib/format.js';

const STATUS_OPTIONS = Object.entries(FILM_STATUS).filter(([key]) => key !== 'archived');

export default function Films() {
  const [rows, setRows] = useState(null);
  const [genres, setGenres] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [filters, setFilters] = useState({ q: '', genre: '', difficulty: '', status: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setRows(null);
    api
      .get('/films', { ...filters, page })
      .then((data) => {
        if (!active) return;
        setRows(data.rows);
        setGenres(data.genres || []);
        setTotal(data.total);
        setPageSize(data.pageSize);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [filters, page]);

  const update = (patch) => {
    setPage(1);
    setFilters((current) => ({ ...current, ...patch }));
  };

  const pages = Math.max(1, Math.ceil(total / (pageSize || 12)));

  return (
    <div className="stack">
      <SectionHead
        kicker="PHÒNG CHIẾU RETAKE"
        title="Danh sách phim"
        desc="Mỗi bộ phim là một thế giới có thật. Hồ sơ đã duyệt có thể đăng ký khi phim mở; kết quả và điểm hoàn thành được lưu vĩnh viễn."
      />

      <div className="panel" style={{ padding: 16 }}>
        <div className="filter-bar">
          <Field label="Tìm kiếm" className="search-field">
            <div className="search-box">
              <Search size={15} />
              <input
                className="input"
                value={filters.q}
                onChange={(event) => update({ q: event.target.value })}
                placeholder="Tên phim, mã phim, thể loại…"
              />
            </div>
          </Field>
          <Field label="Thể loại">
            <select className="select" value={filters.genre} onChange={(event) => update({ genre: event.target.value })}>
              <option value="">Tất cả thể loại</option>
              {genres.map((genre) => (
                <option key={genre} value={genre}>{genre}</option>
              ))}
            </select>
          </Field>
          <Field label="Độ khó">
            <select className="select" value={filters.difficulty} onChange={(event) => update({ difficulty: event.target.value })}>
              <option value="">Mọi độ khó</option>
              {Object.entries(DIFFICULTY).map(([key, label]) => (
                <option key={key} value={key}>{key} — {label}</option>
              ))}
            </select>
          </Field>
          <Field label="Trạng thái">
            <select className="select" value={filters.status} onChange={(event) => update({ status: event.target.value })}>
              <option value="">Mọi trạng thái</option>
              {STATUS_OPTIONS.map(([key, meta]) => (
                <option key={key} value={key}>{meta.label}</option>
              ))}
            </select>
          </Field>
          <button type="button" className="btn btn-ghost" onClick={() => { setFilters({ q: '', genre: '', difficulty: '', status: '' }); setPage(1); }}>
            <Filter size={14} /> Xóa lọc
          </button>
        </div>
      </div>

      {error && <div className="alert alert--danger">{error}</div>}
      {!rows ? (
        <Loader />
      ) : rows.length ? (
        <>
          <div className="grid-cards">
            {rows.map((film) => (
              <FilmCard key={film.id} film={film} />
            ))}
          </div>
          <div className="between">
            <span className="small muted">{total} phim · trang {page}/{pages}</span>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn btn-sm btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                ← Trước
              </button>
              <button type="button" className="btn btn-sm btn-ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                Sau →
              </button>
            </div>
          </div>
        </>
      ) : (
        <Empty title="Không tìm thấy phim phù hợp" desc="Thử mở rộng bộ lọc hoặc xem kho lưu trữ." icon={<Clapperboard />} />
      )}
    </div>
  );
}
