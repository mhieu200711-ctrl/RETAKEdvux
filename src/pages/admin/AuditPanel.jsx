import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../../lib/api.js';
import { Empty, Field, Loader, Panel, useToast } from '../../components/ui.jsx';
import { ROLE_LABEL, fmtDateTime } from '../../lib/format.js';

const ENTITIES = [
  'users',
  'characters',
  'teams',
  'films',
  'film_registrations',
  'film_results',
  'missions',
  'mission_registrations',
  'monsters',
  'items',
  'abilities',
  'achievements',
  'announcements',
  'support_tickets',
  'settings',
  'ng_runs',
];

const pretty = (value) => {
  if (!value) return null;
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
};

export default function AuditPanel() {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);
  const [entity, setEntity] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    setRows(null);
    api
      .get('/admin/audit', { entity, q, page })
      .then((data) => {
        setRows(data.rows);
        setTotal(data.total);
        setPageSize(data.pageSize);
      })
      .catch((err) => toast.error(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entity, q, page]);

  const pages = Math.max(1, Math.ceil(total / (pageSize || 30)));

  return (
    <div className="stack">
      <Panel
        kicker="NHẬT KÝ QUẢN TRỊ"
        title={`${total} thao tác được ghi nhận`}
        actions={
          <div className="row-wrap">
            <Field label="Đối tượng">
              <select className="select" value={entity} onChange={(event) => { setPage(1); setEntity(event.target.value); }}>
                <option value="">Tất cả</option>
                {ENTITIES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="Tìm kiếm" className="search-field">
              <div className="search-box">
                <Search size={15} />
                <input className="input" value={q} onChange={(event) => { setPage(1); setQ(event.target.value); }} placeholder="Hành động, lý do, người thực hiện…" />
              </div>
            </Field>
          </div>
        }
      >
        {!rows ? (
          <Loader />
        ) : rows.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Người thực hiện</th>
                  <th>Hành động</th>
                  <th>Đối tượng</th>
                  <th>Lý do</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="mono tiny">{fmtDateTime(row.created_at)}</td>
                    <td>
                      <strong>{row.actor_name || 'Hệ thống'}</strong>
                      <div className="mono tiny muted">
                        {row.actor_code || '—'} {row.actor_role ? `· ${ROLE_LABEL[row.actor_role] || row.actor_role}` : ''}
                      </div>
                    </td>
                    <td className="mono tiny">{row.action}</td>
                    <td className="tiny">{row.entity}{row.entity_id ? ` #${row.entity_id}` : ''}</td>
                    <td className="tiny">{row.reason || '—'}</td>
                    <td>
                      {(row.before_json || row.after_json) ? (
                        <details>
                          <summary className="tiny" style={{ cursor: 'pointer', color: 'var(--cyan)' }}>Xem</summary>
                          {row.before_json && (
                            <>
                              <div className="tiny muted" style={{ marginTop: 6 }}>Trước</div>
                              <pre className="audit-json">{pretty(row.before_json)}</pre>
                            </>
                          )}
                          {row.after_json && (
                            <>
                              <div className="tiny muted" style={{ marginTop: 6 }}>Sau</div>
                              <pre className="audit-json">{pretty(row.after_json)}</pre>
                            </>
                          )}
                        </details>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Chưa có bản ghi" />
        )}

        <div className="between" style={{ marginTop: 14 }}>
          <span className="small muted">Trang {page}/{pages}</span>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-sm btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Trước</button>
            <button type="button" className="btn btn-sm btn-ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Sau →</button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
