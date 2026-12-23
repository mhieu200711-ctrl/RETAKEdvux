import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Database, Search } from 'lucide-react';
import { api } from '../lib/api.js';
import {
  Badge,
  Empty,
  Field,
  Loader,
  Modal,
  Panel,
  ScoreDots,
  SectionHead,
  SmartImage,
  Tabs,
} from '../components/ui.jsx';
import { fmtNum, tierTone } from '../lib/format.js';

const TYPES = [
  { key: 'monsters', label: 'Quái vật & thực thể' },
  { key: 'items', label: 'Vật phẩm' },
  { key: 'abilities', label: 'Dị năng' },
];

const SCORE_FIELDS = {
  monsters: [
    ['s_atk', 'Sức tấn công'],
    ['s_def', 'Độ bền'],
    ['s_spd', 'Tốc độ'],
    ['s_int', 'Trí tuệ'],
    ['s_pow', 'Dị năng'],
    ['s_rng', 'Phạm vi ảnh hưởng'],
  ],
  items: [
    ['s_effect', 'Hiệu quả tác động'],
    ['s_range', 'Phạm vi'],
    ['s_duration', 'Thời gian duy trì'],
    ['s_uses', 'Số lần sử dụng'],
    ['s_flex', 'Tính linh hoạt'],
  ],
  abilities: [
    ['s_power', 'Sức mạnh hiệu ứng'],
    ['s_range', 'Phạm vi'],
    ['s_duration', 'Thời gian duy trì'],
    ['s_control', 'Khả năng kiểm soát'],
    ['s_flex', 'Tính linh hoạt'],
  ],
};

const DETAIL_FIELDS = {
  monsters: [
    ['description', 'Mô tả'],
    ['origin', 'Nguồn gốc / thông tin đã biết'],
    ['abilities', 'Khả năng và đặc tính'],
    ['appearance', 'Điều kiện xuất hiện'],
    ['rules', 'Quy tắc hoạt động'],
  ],
  items: [
    ['description', 'Mô tả'],
    ['usage', 'Công dụng'],
    ['conditions', 'Điều kiện sử dụng'],
    ['limits', 'Giới hạn'],
    ['duration', 'Thời gian duy trì'],
    ['uses', 'Số lần sử dụng'],
    ['side_effects', 'Tác dụng phụ'],
  ],
  abilities: [
    ['description', 'Mô tả'],
    ['effect', 'Hiệu ứng'],
    ['activation', 'Điều kiện kích hoạt'],
    ['scope', 'Phạm vi'],
    ['duration', 'Thời gian duy trì'],
    ['cost', 'Tiêu hao'],
    ['cooldown', 'Thời gian hồi chiêu'],
    ['side_effects', 'Tác dụng phụ'],
    ['limits', 'Giới hạn sử dụng'],
  ],
};

export default function Codex() {
  const { type = 'monsters' } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  const active = TYPES.some((item) => item.key === type) ? type : 'monsters';

  useEffect(() => {
    let alive = true;
    setData(null);
    api
      .get(`/codex/${active}`, { q })
      .then((payload) => alive && setData(payload))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [active, q]);

  const rows = data?.rows ?? [];

  return (
    <div className="stack">
      <SectionHead
        kicker="KHO DỮ LIỆU RETAKE"
        title="Hồ sơ bí mật"
        desc="Điểm số chỉ dùng để tham khảo và cân bằng. Những thực thể có quy tắc nguy hiểm đặc biệt không nhất thiết phụ thuộc vào tổng điểm."
        actions={
          <Field label="Tìm kiếm" className="search-field">
            <div className="search-box">
              <Search size={15} />
              <input className="input" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Tên, mã hồ sơ…" />
            </div>
          </Field>
        }
      />

      <Tabs
        items={TYPES.map((item) => ({
          key: item.key,
          label: item.label,
          count: data?.meta?.counts?.[item.key],
        }))}
        value={active}
        onChange={(next) => {
          setSelected(null);
          navigate(`/codex/${next}`);
        }}
      />

      {error && <div className="alert alert--danger">{error}</div>}
      {!data ? (
        <Loader label="ĐANG GIẢI MÃ KHO DỮ LIỆU" />
      ) : rows.length ? (
        <div className="grid-cards">
          {rows.map((row) => (
            <button key={row.id} type="button" className="codex-card" onClick={() => setSelected(row)}>
              <div className="codex-media">
                <SmartImage src={row.image_url} alt={row.name} label={row.code} />
              </div>
              <div className="codex-body">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="code-chip">{row.code}</span>
                  <Badge tone={tierTone(row.tier) || 'info'}>
                    {active === 'monsters' ? row.tier : `${row.total} điểm`}
                  </Badge>
                </div>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{row.name}</div>
                <p className="small dim" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {row.description || 'Chưa có mô tả.'}
                </p>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="mono tiny muted">{active === 'monsters' ? `${row.total}/30` : `${row.total}/25`}</span>
                  <span className="tiny" style={{ color: 'var(--cyan)' }}>MỞ HỒ SƠ →</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <Empty title="Không có hồ sơ phù hợp" desc="Thử từ khóa khác." icon={<Database />} />
      )}

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        kicker={selected?.code}
        title={selected?.name}
        wide
        footer={<button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>Đóng hồ sơ</button>}
      >
        {selected && (
          <div className="stack">
            <div className="row-wrap">
              <Badge tone={tierTone(selected.tier) || 'info'}>
                {active === 'monsters' ? selected.tier : `${selected.total} điểm đánh giá`}
              </Badge>
              {active === 'monsters' && <Badge tone="muted">Tổng {selected.total}/30</Badge>}
            </div>
            <div style={{ height: 180, borderRadius: 12, overflow: 'hidden' }}>
              <SmartImage src={selected.image_url} alt={selected.name} label={selected.code} />
            </div>
            <div className="stack-sm">
              {DETAIL_FIELDS[active].map(([key, label]) =>
                selected[key] ? (
                  <div key={key}>
                    <div className="field-label" style={{ marginBottom: 4 }}>{label}</div>
                    <p className="prose small" style={{ whiteSpace: 'pre-wrap' }}>{selected[key]}</p>
                  </div>
                ) : null
              )}
            </div>
            <Panel kicker="ĐÁNH GIÁ" title="Thang điểm 5">
              <div className="score-grid">
                {SCORE_FIELDS[active].map(([key, label]) => (
                  <div key={key} className="score-cell">
                    <div className="between">
                      <span className="tiny dim">{label}</span>
                      <span className="mono tiny">{selected[key]}/5</span>
                    </div>
                    <ScoreDots value={selected[key]} tone={active === 'abilities' ? 'violet' : ''} />
                  </div>
                ))}
              </div>
              <div className="divider" style={{ margin: '14px 0' }} />
              <div className="between">
                <span className="small dim">Tổng điểm</span>
                <span className="mono" style={{ fontSize: '1.1rem' }}>{fmtNum(selected.total)}</span>
              </div>
            </Panel>
            <Link to="/account" className="small">Dữ liệu cá nhân của tôi →</Link>
          </div>
        )}
      </Modal>
    </div>
  );
}
