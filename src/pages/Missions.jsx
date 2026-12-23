import { useEffect, useState } from 'react';
import { Crosshair, Search, Sparkles } from 'lucide-react';
import { api } from '../lib/api.js';
import { MissionCard } from '../components/cards.jsx';
import { Empty, Field, Loader, SectionHead } from '../components/ui.jsx';
import { MISSION_STATUS } from '../lib/format.js';

export default function Missions({ kind = 'mission' }) {
  const [rows, setRows] = useState(null);
  const [filters, setFilters] = useState({ q: '', status: '' });
  const [error, setError] = useState('');

  const isEvent = kind === 'event';

  useEffect(() => {
    let active = true;
    setRows(null);
    api
      .get('/missions', { kind, ...filters })
      .then((data) => active && setRows(data.rows))
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [kind, filters]);

  return (
    <div className="stack">
      <SectionHead
        kicker={isEvent ? 'LỊCH SỰ KIỆN GHA' : 'BẢNG ĐIỀU PHỐI NHIỆM VỤ'}
        title={isEvent ? 'Sự kiện' : 'Nhiệm vụ'}
        desc={
          isEvent
            ? 'Các sự kiện do GHA tổ chức: trao đổi manh mối, triển lãm dị vật, hoạt động cộng đồng.'
            : 'Nhiệm vụ được ban điều hành giao cho diễn viên. Hoàn thành hợp lệ sẽ nhận RT theo mức đã thiết lập.'
        }
        actions={
          <div className="row" style={{ gap: 8 }}>
            <Field label="Tìm kiếm" className="search-field">
              <div className="search-box">
                <Search size={15} />
                <input
                  className="input"
                  value={filters.q}
                  onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
                  placeholder={isEvent ? 'Tên sự kiện…' : 'Tên nhiệm vụ…'}
                />
              </div>
            </Field>
            <Field label="Trạng thái">
              <select
                className="select"
                value={filters.status}
                onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
              >
                <option value="">Mọi trạng thái</option>
                {Object.entries(MISSION_STATUS)
                  .filter(([key]) => key !== 'archived')
                  .map(([key, meta]) => (
                    <option key={key} value={key}>{meta.label}</option>
                  ))}
              </select>
            </Field>
          </div>
        }
      />

      {error && <div className="alert alert--danger">{error}</div>}
      {!rows ? (
        <Loader />
      ) : rows.length ? (
        <div className="grid-2">
          {rows.map((item) => (
            <MissionCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <Empty
          title={isEvent ? 'Chưa có sự kiện nào' : 'Chưa có nhiệm vụ nào'}
          desc="Ban điều hành sẽ công bố khi có hoạt động mới."
          icon={isEvent ? <Sparkles /> : <Crosshair />}
        />
      )}
    </div>
  );
}
