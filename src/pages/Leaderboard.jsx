import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { api } from '../lib/api.js';
import { Avatar, Empty, Loader, Panel, SectionHead, Tabs } from '../components/ui.jsx';
import { fmtNum } from '../lib/format.js';

const METRICS = [
  { key: 'films', label: 'Phim đã tham gia', unit: 'phim' },
  { key: 'missions', label: 'Nhiệm vụ hoàn thành', unit: 'nhiệm vụ' },
  { key: 'rt', label: 'Tổng RT nhận được', unit: 'RT' },
  { key: 'endings', label: 'Ending mạnh', unit: 'ending' },
  { key: 'events', label: 'Sự kiện tham gia', unit: 'sự kiện' },
];

export default function Leaderboard() {
  const [data, setData] = useState(null);
  const [metric, setMetric] = useState('films');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/leaderboard').then(setData).catch((err) => setError(err.message));
  }, []);

  const active = METRICS.find((item) => item.key === metric);
  const rows = data?.[metric] ?? [];

  return (
    <div className="stack">
      <SectionHead
        kicker="THỐNG KÊ THÀNH TÍCH"
        title="Bảng xếp hạng"
        desc="Đây là hệ thống thống kê thành tích, không phải hệ thống cấp bậc diễn viên."
      />

      <Tabs items={METRICS.map((item) => ({ key: item.key, label: item.label }))} value={metric} onChange={setMetric} />

      {error && <div className="alert alert--danger">{error}</div>}
      {!data ? (
        <Loader label="ĐANG TỔNG HỢP THÀNH TÍCH" />
      ) : (
        <Panel kicker={active.label.toUpperCase()} title={`Top ${Math.min(10, rows.length)} diễn viên`}>
          {rows.length ? (
            <div className="stack-sm">
              {rows.map((row, index) => (
                <Link key={`${row.code}-${index}`} to={`/characters/${row.code}`} className="leader-row">
                  <span className="leader-rank">{index === 0 ? '01' : index === 1 ? '02' : index === 2 ? '03' : String(index + 1).padStart(2, '0')}</span>
                  <Avatar src={row.avatar_url} name={row.name} size="sm" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{row.name}</div>
                    <div className="mono tiny muted">{row.code}</div>
                  </div>
                  <div className="leader-value">
                    {metric === 'endings' ? (
                      <>
                        {fmtNum(row.value)} {active.unit}
                        <div className="tiny muted">Hidden {row.hidden} · Good {row.good}</div>
                      </>
                    ) : (
                      <>
                        {fmtNum(row.value)} <span className="tiny muted">{active.unit}</span>
                      </>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <Empty title="Chưa có dữ liệu xếp hạng" desc="Bảng sẽ cập nhật khi có kết quả hoạt động." icon={<Trophy />} />
          )}
        </Panel>
      )}
    </div>
  );
}
