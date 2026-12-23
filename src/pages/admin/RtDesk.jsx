import { useCallback, useEffect, useMemo, useState } from 'react';
import { Coins, Search } from 'lucide-react';
import { api } from '../../lib/api.js';
import {
  Alert,
  Badge,
  Empty,
  Field,
  Loader,
  Panel,
  useToast,
} from '../../components/ui.jsx';
import { fmtDateTime, fmtNum } from '../../lib/format.js';

export default function RtDesk() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [characters, setCharacters] = useState([]);
  const [ledger, setLedger] = useState(null);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({ user_id: '', amount: '', reason: '', character_id: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadLedger = useCallback(() => {
    setLedger(null);
    api
      .get('/admin/rt', { q, page })
      .then((data) => {
        setLedger(data.rows);
        setTotal(data.total);
      })
      .catch((err) => toast.error(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, page]);

  useEffect(() => {
    api.get('/admin/c/users', { pageSize: 60 }).then((data) => setUsers(data.rows)).catch(() => {});
    api.get('/admin/c/characters', { pageSize: 60 }).then((data) => setCharacters(data.rows)).catch(() => {});
    loadLedger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(loadLedger, [loadLedger]);

  const selectedUser = users.find((user) => String(user.id) === String(form.user_id));
  const userCharacters = useMemo(
    () => characters.filter((character) => String(character.user_id) === String(form.user_id)),
    [characters, form.user_id]
  );

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/admin/rt', {
        user_id: Number(form.user_id),
        amount: Number(form.amount),
        reason: form.reason,
        character_id: form.character_id ? Number(form.character_id) : null,
      });
      toast.success('Đã cập nhật số dư RT và ghi nhật ký.');
      setForm({ user_id: '', amount: '', reason: '', character_id: '' });
      loadLedger();
      api.get('/admin/c/users', { pageSize: 60 }).then((data) => setUsers(data.rows)).catch(() => {});
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="split">
        <Panel kicker="ĐIỀU CHỈNH RT" title="Cộng / trừ RT">
          <form onSubmit={submit} className="stack-sm">
            {error && <Alert tone="danger">{error}</Alert>}
            <Field label="Tài khoản nhận">
              <select className="select" required value={form.user_id} onChange={(event) => setForm({ ...form, user_id: event.target.value, character_id: '' })}>
                <option value="">— Chọn tài khoản —</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>{user.code} — {user.display_name} ({fmtNum(user.rt_balance)} RT)</option>
                ))}
              </select>
            </Field>
            {selectedUser && (
              <div className="row-wrap">
                <Badge tone="info">Số dư hiện tại: {fmtNum(selectedUser.rt_balance)} RT</Badge>
                {form.amount !== '' && Number(form.amount) !== 0 && (
                  <Badge tone={Number(form.amount) > 0 ? 'ok' : 'danger'}>
                    Sau giao dịch: {fmtNum(selectedUser.rt_balance + Number(form.amount))} RT
                  </Badge>
                )}
              </div>
            )}
            <div className="form-grid">
              <Field label="Số RT" hint="Nhập số âm để trừ.">
                <input className="input" type="number" required value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} />
              </Field>
              <Field label="Nhân vật liên quan">
                <select className="select" value={form.character_id} onChange={(event) => setForm({ ...form, character_id: event.target.value })}>
                  <option value="">Không gắn nhân vật</option>
                  {userCharacters.map((character) => (
                    <option key={character.id} value={character.id}>{character.code} — {character.name}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Lý do" hint="Bắt buộc. Ví dụ: Roleplay #12 — 320 chữ hợp lệ.">
              <textarea className="textarea" rows={2} required value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
            </Field>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              <Coins size={14} /> {busy ? 'ĐANG CẬP NHẬT…' : 'XÁC NHẬN GIAO DỊCH'}
            </button>
            <p className="tiny muted">
              Mọi giao dịch lưu người thực hiện, thời gian, lý do và được ghi vào nhật ký quản trị.
            </p>
          </form>
        </Panel>

        <Panel kicker="QUY CHẾ" title="Nguyên tắc RT">
          <div className="stack-sm small dim">
            <p>· Tỷ lệ quy đổi roleplay: 1 chữ = 1 RT, không tính OOC, spam hoặc ký tự lặp.</p>
            <p>· Roleplay diễn ra ngoài website; quản trị nhập số RT được duyệt thủ công.</p>
            <p>· Thưởng nhiệm vụ theo mức đã thiết lập khi tạo nhiệm vụ.</p>
            <p>· Thưởng Ending theo mức đã thiết lập trước khi phim mở đăng ký.</p>
            <p>· Có thể điều chỉnh khi cộng thiếu, cộng nhầm hoặc phát hiện gian lận — luôn kèm lý do.</p>
          </div>
        </Panel>
      </div>

      <Panel
        kicker="SỔ CÁI RT"
        title={`Lịch sử giao dịch · ${total}`}
        actions={
          <Field label="Tìm kiếm" className="search-field">
            <div className="search-box">
              <Search size={15} />
              <input className="input" value={q} onChange={(event) => { setPage(1); setQ(event.target.value); }} placeholder="Mã tài khoản, tên, lý do…" />
            </div>
          </Field>
        }
        flush
      >
        {!ledger ? (
          <Loader />
        ) : ledger.length ? (
          <div className="table-wrap" style={{ border: 0 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Tài khoản</th>
                  <th>Nhân vật</th>
                  <th>Lý do</th>
                  <th>Người thực hiện</th>
                  <th className="num">RT</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((row) => (
                  <tr key={row.id}>
                    <td className="mono tiny">{fmtDateTime(row.created_at)}</td>
                    <td><strong>{row.user_name}</strong><div className="mono tiny muted">{row.user_code}</div></td>
                    <td className="tiny">{row.character_name || '—'}</td>
                    <td className="tiny">{row.reason}</td>
                    <td className="tiny">{row.actor_name || 'Hệ thống'}</td>
                    <td className="num" style={{ color: row.amount > 0 ? 'var(--ok)' : 'var(--danger)' }}>
                      {row.amount > 0 ? '+' : ''}{fmtNum(row.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="panel-body"><Empty title="Chưa có giao dịch" /></div>
        )}
      </Panel>
    </div>
  );
}
