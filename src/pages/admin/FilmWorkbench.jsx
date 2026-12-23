import { useCallback, useEffect, useMemo, useState } from 'react';
import { Clapperboard, Plus, RefreshCw, RotateCcw } from 'lucide-react';
import { api } from '../../lib/api.js';
import {
  Alert,
  Avatar,
  Badge,
  Empty,
  Field,
  Loader,
  Panel,
  StatusBadge,
  useToast,
} from '../../components/ui.jsx';
import {
  ENDING,
  FILM_STATUS,
  REGISTRATION_STATUS,
  fmtDate,
  fmtDateTime,
  fmtNum,
  gradeTone,
  toInputDateTime,
} from '../../lib/format.js';

const CRITERIA = [
  { key: 'score_main', label: 'Nhiệm vụ chính', max: 40 },
  { key: 'score_side', label: 'Nhiệm vụ phụ', max: 20 },
  { key: 'score_clues', label: 'Khám phá manh mối', max: 15 },
  { key: 'score_events', label: 'Xử lý sự kiện', max: 15 },
  { key: 'score_finish', label: 'Điều kiện kết thúc', max: 10 },
];

const gradeFor = (score) => {
  if (score >= 100) return 'Hoàn hảo';
  if (score >= 80) return 'Rất cao';
  if (score >= 60) return 'Cao';
  if (score >= 40) return 'Trung bình';
  if (score >= 20) return 'Thấp';
  return 'Rất thấp';
};

export default function FilmWorkbench({ initialFilm }) {
  const toast = useToast();
  const [films, setFilms] = useState([]);
  const [filmId, setFilmId] = useState(initialFilm ? Number(initialFilm) : null);
  const [panel, setPanel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState({
    character_id: '',
    ending: 'normal',
    score_main: 0,
    score_side: 0,
    score_clues: 0,
    score_events: 0,
    score_finish: 0,
    notes: '',
    grant_reward: true,
  });
  const [ng, setNg] = useState({ reason: '', started_at: '', status: 'active', notes: '' });

  useEffect(() => {
    api
      .get('/admin/c/films', { pageSize: 60 })
      .then((data) => {
        setFilms(data.rows);
        if (!filmId && data.rows[0]) setFilmId(data.rows[0].id);
      })
      .catch((err) => toast.error(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPanel = useCallback(() => {
    if (!filmId) return;
    setPanel(null);
    api
      .get(`/admin/films/${filmId}/panel`)
      .then(setPanel)
      .catch((err) => toast.error(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filmId]);

  useEffect(loadPanel, [loadPanel]);

  const approved = useMemo(
    () => (panel?.registrations || []).filter((row) => row.status === 'approved'),
    [panel]
  );

  const total = CRITERIA.reduce((sum, item) => sum + (Number(result[item.key]) || 0), 0);

  const act = async (fn, message) => {
    setBusy(true);
    try {
      await fn();
      toast.success(message);
      loadPanel();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setRegistration = (regId, status) =>
    act(() => api.post(`/admin/films/${filmId}/registrations/${regId}`, { status }), 'Đã cập nhật đăng ký.');

  const submitResult = async (event) => {
    event.preventDefault();
    if (!result.character_id) {
      toast.error('Chọn diễn viên trước khi nhập kết quả.');
      return;
    }
    await act(
      () =>
        api.post(`/admin/films/${filmId}/results`, {
          ...result,
          character_id: Number(result.character_id),
        }),
      'Đã lưu kết quả phim.'
    );
    setResult((current) => ({ ...current, character_id: '', notes: '', score_main: 0, score_side: 0, score_clues: 0, score_events: 0, score_finish: 0 }));
  };

  const submitNg = async (event) => {
    event.preventDefault();
    await act(() => api.post(`/admin/films/${filmId}/ng`, ng), 'Đã tạo lượt NG mới.');
    setNg({ reason: '', started_at: '', status: 'active', notes: '' });
  };

  if (!films.length) return <Loader label="ĐANG TẢI DANH MỤC PHIM" />;

  return (
    <div className="stack">
      <Panel
        kicker="PHÒNG ĐIỀU HÀNH PHIM"
        title="Đăng ký, kết quả và khởi chạy lại"
        actions={
          <button type="button" className="btn btn-sm btn-ghost" onClick={loadPanel}>
            <RefreshCw size={14} /> Tải lại
          </button>
        }
      >
        <div className="filter-bar">
          <Field label="Chọn phim" className="search-field">
            <select className="select" value={filmId ?? ''} onChange={(event) => setFilmId(Number(event.target.value))}>
              {films.map((film) => (
                <option key={film.id} value={film.id}>{film.code} — {film.title}</option>
              ))}
            </select>
          </Field>
          {panel && (
            <div className="row-wrap" style={{ paddingBottom: 4 }}>
              <StatusBadge map={FILM_STATUS} value={panel.film.status} />
              <Badge tone="muted">{panel.registrations.length} đăng ký</Badge>
              <Badge tone="info">{panel.results.length} kết quả</Badge>
              <Badge tone="violet">{panel.runs.length} lượt NG</Badge>
            </div>
          )}
        </div>
      </Panel>

      {!panel ? (
        <Loader />
      ) : (
        <>
          <Panel kicker={panel.film.code} title="Mức thưởng và lịch trình">
            <div className="grid-2">
              <div className="reward-grid">
                {['bad', 'normal', 'good', 'hidden'].map((key) => (
                  <div key={key} className={`reward${key === 'hidden' ? ' reward--hidden' : ''}`}>
                    <div className="reward-label">{ENDING[key].label}</div>
                    <div className="reward-value">
                      {panel.film[`reward_${key}`] != null ? `${fmtNum(panel.film[`reward_${key}`])} RT` : 'Chưa đặt'}
                    </div>
                  </div>
                ))}
              </div>
              <div className="small dim">
                <div>Mở đăng ký: {panel.film.registration_opens_at ? fmtDateTime(panel.film.registration_opens_at) : '—'}</div>
                <div>Đóng đăng ký: {panel.film.registration_closes_at ? fmtDateTime(panel.film.registration_closes_at) : '—'}</div>
                <div>Bắt đầu: {panel.film.starts_at ? fmtDateTime(panel.film.starts_at) : '—'}</div>
                <div>Kết thúc: {panel.film.ends_at ? fmtDateTime(panel.film.ends_at) : '—'}</div>
                <div style={{ marginTop: 8 }}>Số người: {panel.film.min_players}–{panel.film.max_players}</div>
              </div>
            </div>
          </Panel>

          <div className="grid-2">
            <Panel kicker="ĐĂNG KÝ" title={`Danh sách đăng ký (${panel.registrations.length})`} flush>
              {panel.registrations.length ? (
                <div className="table-wrap" style={{ border: 0 }}>
                  <table className="table table--compact">
                    <thead>
                      <tr>
                        <th>Diễn viên</th>
                        <th>Trạng thái</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {panel.registrations.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <div className="row" style={{ gap: 8 }}>
                              <Avatar src={row.avatar_url} name={row.character_name} size="sm" />
                              <div>
                                <strong>{row.character_name}</strong>
                                <div className="mono tiny muted">{row.character_code} · {row.owner_name}</div>
                              </div>
                            </div>
                          </td>
                          <td><StatusBadge map={REGISTRATION_STATUS} value={row.status} /></td>
                          <td>
                            <div className="row" style={{ gap: 4 }}>
                              {row.status !== 'approved' && (
                                <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => setRegistration(row.id, 'approved')}>
                                  Duyệt
                                </button>
                              )}
                              {row.status !== 'rejected' && (
                                <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => setRegistration(row.id, 'rejected')}>
                                  Từ chối
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="panel-body"><Empty title="Chưa có đăng ký" icon={<Clapperboard />} /></div>
              )}
            </Panel>

            <Panel kicker="KHỞI CHẠY LẠI" title={`Lượt NG (${panel.runs.length})`}>
              <form onSubmit={submitNg} className="stack-sm">
                <Field label="Lý do NG">
                  <input className="input" required value={ng.reason} onChange={(event) => setNg({ ...ng, reason: event.target.value })} />
                </Field>
                <div className="form-grid">
                  <Field label="Thời gian bắt đầu">
                    <input className="input" type="datetime-local" value={ng.started_at} onChange={(event) => setNg({ ...ng, started_at: event.target.value })} />
                  </Field>
                  <Field label="Trạng thái">
                    <select className="select" value={ng.status} onChange={(event) => setNg({ ...ng, status: event.target.value })}>
                      <option value="active">Đang diễn ra</option>
                      <option value="finished">Đã kết thúc</option>
                      <option value="cancelled">Đã hủy</option>
                    </select>
                  </Field>
                </div>
                <Field label="Ghi chú dữ liệu">
                  <textarea className="textarea" rows={2} value={ng.notes} onChange={(event) => setNg({ ...ng, notes: event.target.value })} placeholder="Vật phẩm, dị năng, ký ức được xử lý thế nào…" />
                </Field>
                <button className="btn btn-sm" type="submit" disabled={busy}>
                  <RotateCcw size={14} /> Tạo lượt NG mới
                </button>
              </form>
              {panel.runs.length > 0 && (
                <div className="timeline" style={{ marginTop: 12 }}>
                  {panel.runs.map((run) => (
                    <div className="timeline-item" key={run.id}>
                      <span className="timeline-dot" />
                      <div>
                        <div style={{ fontWeight: 600 }}>Lượt #{run.run_number}</div>
                        <div className="tiny dim">{run.reason}</div>
                        <div className="mono tiny muted">{fmtDateTime(run.started_at)}</div>
                      </div>
                      <span className="timeline-time">
                        <Badge tone={run.status === 'active' ? 'info' : run.status === 'finished' ? 'ok' : 'muted'}>{run.status}</Badge>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <Panel kicker="ĐIỂM HOÀN THÀNH" title="Nhập kết quả phim" >
            <form onSubmit={submitResult} className="stack-sm">
              <div className="form-grid">
                <Field label="Diễn viên" hint="Chỉ hiển thị đăng ký đã được duyệt.">
                  <select className="select" value={result.character_id} onChange={(event) => setResult({ ...result, character_id: event.target.value })}>
                    <option value="">— Chọn diễn viên —</option>
                    {approved.map((row) => (
                      <option key={row.id} value={row.character_id}>{row.character_code} — {row.character_name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Ending">
                  <select className="select" value={result.ending} onChange={(event) => setResult({ ...result, ending: event.target.value })}>
                    {Object.entries(ENDING).map(([key, meta]) => (
                      <option key={key} value={key}>{meta.label}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="form-grid">
                {CRITERIA.map((item) => (
                  <Field key={item.key} label={`${item.label} (tối đa ${item.max})`}>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      max={item.max}
                      value={result[item.key]}
                      onChange={(event) => setResult({ ...result, [item.key]: Number(event.target.value) })}
                    />
                  </Field>
                ))}
              </div>
              <Field label="Ghi chú kết quả">
                <textarea className="textarea" rows={2} value={result.notes} onChange={(event) => setResult({ ...result, notes: event.target.value })} />
              </Field>
              <label className="checkbox">
                <input type="checkbox" checked={result.grant_reward} onChange={(event) => setResult({ ...result, grant_reward: event.target.checked })} />
                Cộng RT thưởng theo Ending ngay khi lưu
              </label>
              <div className="between">
                <span className="small dim">
                  Tổng: <b className="mono">{total}/100</b> · Xếp loại: <Badge tone={gradeTone(gradeFor(total))}>{gradeFor(total)}</Badge>
                </span>
                <button className="btn btn-primary" type="submit" disabled={busy}>
                  <Plus size={14} /> Lưu kết quả
                </button>
              </div>
            </form>
          </Panel>

          <Panel kicker="KẾT QUẢ ĐÃ LƯU" title={`Bảng kết quả (${panel.results.length})`} flush>
            {panel.results.length ? (
              <div className="table-wrap" style={{ border: 0 }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Diễn viên</th>
                      <th>Ending</th>
                      <th className="num">Nhiệm vụ</th>
                      <th className="num">Phụ</th>
                      <th className="num">Manh mối</th>
                      <th className="num">Sự kiện</th>
                      <th className="num">Kết thúc</th>
                      <th className="num">Tổng</th>
                      <th>Xếp loại</th>
                      <th className="num">RT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {panel.results.map((row) => (
                      <tr key={row.id}>
                        <td><strong>{row.character_name}</strong><div className="mono tiny muted">{row.character_code}</div></td>
                        <td><Badge tone={ENDING[row.ending]?.tone || 'muted'}>{ENDING[row.ending]?.label || row.ending}</Badge></td>
                        <td className="num">{row.score_main}</td>
                        <td className="num">{row.score_side}</td>
                        <td className="num">{row.score_clues}</td>
                        <td className="num">{row.score_events}</td>
                        <td className="num">{row.score_finish}</td>
                        <td className="num">{row.total_score}</td>
                        <td><Badge tone={gradeTone(row.grade)}>{row.grade}</Badge></td>
                        <td className="num">+{fmtNum(row.reward_rt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="panel-body"><Empty title="Chưa có kết quả" /></div>
            )}
          </Panel>

          {approved.length === 0 && (
            <Alert tone="warn">Chưa có đăng ký nào được duyệt cho phim này, nên chưa thể nhập kết quả.</Alert>
          )}
        </>
      )}
    </div>
  );
}
