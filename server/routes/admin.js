import { Router } from 'express';
import path from 'node:path';
import { db, allocCode, getSetting, setSetting, DATA_DIR, syncCodeCounter } from '../db.js';
import { requireAdmin, hashPassword, validatePassword } from '../auth.js';
import { COLLECTIONS, CODE_PREFIX, SCORE_FIELDS, optionsFor, FILM_STATUS } from '../schema.js';
import {
  fail,
  str,
  int,
  optionalInt,
  audit,
  notify,
  notifyAdmins,
  pageParams,
  computeFilmScore,
  monsterTier,
  ENDINGS,
  ROLE_LABELS,
  parseJson,
} from '../lib.js';

const router = Router();
router.use(requireAdmin);

/* ------------------------------------------------------------ utilities --- */

function collectionOf(req) {
  const def = COLLECTIONS[req.params.collection];
  if (!def) fail(404, 'Mục quản lý không tồn tại.');
  if (!def.roles.includes(req.user.role)) fail(403, 'Vai trò của bạn không có quyền với mục này.');
  return def;
}

function normalizeLinks(raw) {
  if (raw == null || raw === '') return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item) => ({ label: str(item.label, { max: 120 }), url: str(item.url, { max: 500 }) }))
      .filter((item) => item.url);
  }
  return String(raw)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, ...rest] = line.split('|');
      return rest.length ? { label: label.trim(), url: rest.join('|').trim() } : { label: 'Bài viết gốc', url: line };
    });
}

function validUrl(value, field) {
  if (!value) return '';
  if (!/^https?:\/\/[^\s]+$/i.test(value)) fail(400, `${field} phải là liên kết http(s) hợp lệ.`);
  return value;
}

function coerce(field, raw) {
  switch (field.type) {
    case 'number':
      return optionalInt(raw, { min: field.min ?? 0, max: field.max ?? 1000000, field: field.label });
    case 'checkbox':
      return raw ? 1 : 0;
    case 'links':
      return JSON.stringify(normalizeLinks(raw).map((item) => ({ ...item, url: validUrl(item.url, 'Liên kết') })));
    case 'select': {
      const options = field.options ?? [];
      if (!options.some((option) => option.value === raw)) fail(400, `${field.label} không hợp lệ.`);
      return String(raw);
    }
    case 'url':
      return validUrl(str(raw, { max: 500 }), field.label);
    default:
      return str(raw, { max: 20000, field: field.label });
  }
}

function buildValues(def, body, creating) {
  const data = {};
  for (const field of def.fields) {
    if (field.name === 'password' || field.name === 'broadcast') continue;
    const provided = body[field.name] !== undefined;
    if (['user', 'team', 'character'].includes(field.type)) {
      const id = provided ? optionalInt(body[field.name], { min: 1, max: 1e9 }) : null;
      if (creating && field.required && !id) fail(400, `${field.label} là bắt buộc.`);
      if (provided || creating) data[field.name] = id ?? null;
      continue;
    }
    if (!provided && !creating) continue;
    if (field.required && String(body[field.name] ?? '').trim() === '') {
      fail(400, `${field.label} không được để trống.`);
    }
    data[field.name] = coerce(field, provided ? body[field.name] : field.type === 'checkbox' ? 0 : '');
  }
  return data;
}

function applyDerived(collection, data) {
  const scoreFields = SCORE_FIELDS[collection];
  if (scoreFields) {
    const total = scoreFields.reduce((sum, key) => sum + (Number(data[key]) || 0), 0);
    data.total = total;
    if (collection === 'monsters') data.tier = monsterTier(total);
  }
}

function stripSensitive(row) {
  if (!row) return row;
  const { password_hash, ...rest } = row;
  return rest;
}

/* ---------------------------------------------------------------- meta --- */

router.get('/meta', (req, res) => {
  const collections = Object.entries(COLLECTIONS)
    .filter(([, def]) => def.roles.includes(req.user.role))
    .map(([key, def]) => ({
      key,
      label: def.label,
      singular: def.singular,
      list: def.list,
      fields: def.fields.map((field) => ({
        ...field,
        options: field.options ?? (['user', 'team', 'character'].includes(field.type) ? optionsFor(field, db) : undefined),
      })),
    }));
  res.json({
    role: req.user.role,
    role_label: ROLE_LABELS[req.user.role] ?? req.user.role,
    collections,
    endings: ENDINGS,
    film_status: FILM_STATUS,
    settings: Object.fromEntries(
      db
        .prepare('SELECT key, value FROM settings')
        .all()
        .map((row) => [row.key, row.value])
    ),
  });
});

/* ------------------------------------------------------------ overview --- */

router.get('/overview', (req, res) => {
  const one = (sql, ...args) => db.prepare(sql).get(...args)?.n ?? 0;
  const stats = {
    players: one(`SELECT COUNT(*) AS n FROM users WHERE role = 'player'`),
    locked: one(`SELECT COUNT(*) AS n FROM users WHERE status = 'locked'`),
    characters: one(`SELECT COUNT(*) AS n FROM characters WHERE status = 'approved'`),
    pending_characters: one(`SELECT COUNT(*) AS n FROM characters WHERE status = 'pending'`),
    teams: one(`SELECT COUNT(*) AS n FROM teams WHERE status = 'active'`),
    pending_teams: one(`SELECT COUNT(*) AS n FROM teams WHERE status = 'pending'`),
    films_open: one(`SELECT COUNT(*) AS n FROM films WHERE status = 'open' AND archived = 0`),
    films_running: one(`SELECT COUNT(*) AS n FROM films WHERE status = 'running' AND archived = 0`),
    pending_film_regs: one(`SELECT COUNT(*) AS n FROM film_registrations WHERE status = 'pending'`),
    pending_mission_regs: one(`SELECT COUNT(*) AS n FROM mission_registrations WHERE status = 'pending'`),
    open_tickets: one(`SELECT COUNT(*) AS n FROM support_tickets WHERE status IN ('new','processing')`),
    rt_today: one(`SELECT COALESCE(SUM(amount),0) AS n FROM rt_transactions WHERE date(created_at) = date('now')`),
    entities: one(`SELECT COUNT(*) AS n FROM monsters`),
  };

  const recentAudit = db
    .prepare(
      `SELECT a.*, u.display_name AS actor_name, u.code AS actor_code
       FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY datetime(a.created_at) DESC LIMIT 8`
    )
    .all();
  const recentRt = db
    .prepare(
      `SELECT t.*, u.display_name AS user_name, u.code AS user_code, a.display_name AS actor_name
       FROM rt_transactions t JOIN users u ON u.id = t.user_id LEFT JOIN users a ON a.id = t.actor_id
       ORDER BY datetime(t.created_at) DESC LIMIT 6`
    )
    .all();
  const pendingCharacters = db
    .prepare(
      `SELECT c.id, c.code, c.name, c.avatar_url, c.created_at, u.display_name AS owner_name
       FROM characters c JOIN users u ON u.id = c.user_id WHERE c.status = 'pending'
       ORDER BY datetime(c.created_at) ASC LIMIT 5`
    )
    .all();
  const pendingRegs = db
    .prepare(
      `SELECT r.id, r.created_at, f.code AS film_code, f.title, c.name AS character_name
       FROM film_registrations r JOIN films f ON f.id = r.film_id JOIN characters c ON c.id = r.character_id
       WHERE r.status = 'pending' ORDER BY datetime(r.created_at) ASC LIMIT 5`
    )
    .all();
  const alerts = [];
  const closing = db
    .prepare(
      `SELECT code, title, registration_closes_at FROM films
       WHERE status = 'open' AND registration_closes_at IS NOT NULL
         AND datetime(registration_closes_at) BETWEEN datetime('now') AND datetime('now','+3 day')`
    )
    .all();
  for (const film of closing) {
    alerts.push({ level: 'warning', text: `Phim ${film.code} đóng đăng ký lúc ${film.registration_closes_at}.` });
  }
  const dangerous = db.prepare(`SELECT COUNT(*) AS n FROM monsters WHERE total >= 26`).get().n;
  if (dangerous) alerts.push({ level: 'critical', text: `${dangerous} thực thể ở mức "Đặc biệt nguy hiểm" trong kho dữ liệu.` });
  if (stats.pending_characters) alerts.push({ level: 'info', text: `${stats.pending_characters} hồ sơ OC đang chờ duyệt.` });

  res.json({ stats, recentAudit, recentRt, pendingCharacters, pendingRegs, alerts });
});

/* --------------------------------------------------------------- CRUD --- */

router.get('/c/:collection', (req, res) => {
  const def = collectionOf(req);
  const { page, size, offset } = pageParams(req.query, 20);
  const where = [];
  const args = [];
  if (req.query.q) {
    where.push(`(${def.search.map((field) => `${field} LIKE ?`).join(' OR ')})`);
    for (const _ of def.search) args.push(`%${req.query.q}%`);
  }
  if (req.query.status && def.fields.some((field) => field.name === 'status')) {
    where.push('status = ?');
    args.push(req.query.status);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS n FROM ${def.table} ${clause}`).get(...args).n;
  const rows = db
    .prepare(`SELECT * FROM ${def.table} ${clause} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .all(...args, size, offset)
    .map(stripSensitive);
  res.json({ rows, total, page, pageSize: size, label: def.label, list: def.list });
});

router.get('/c/:collection/:id', (req, res) => {
  const def = collectionOf(req);
  const row = db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(Number(req.params.id) || -1);
  if (!row) fail(404, 'Không tìm thấy dữ liệu.');
  res.json({ row: stripSensitive(row), fields: def.fields.map((f) => ({ ...f, options: f.options ?? optionsFor(f, db) })) });
});

router.post('/c/:collection', (req, res) => {
  const def = collectionOf(req);
  const collection = req.params.collection;
  const data = buildValues(def, req.body, true);
  applyDerived(collection, data);

  const prefix = CODE_PREFIX[collection];
  if (prefix) data.code = allocCode(prefix[0], prefix[1]);
  if (collection === 'users') {
    if (!req.body.password) fail(400, 'Mật khẩu là bắt buộc khi tạo tài khoản.');
    data.password_hash = hashPassword(validatePassword(req.body.password));
    if (!data.role) data.role = 'player';
  }
  if (collection === 'films' && data.status == null) data.status = 'preparing';

  const cols = Object.keys(data);
  const sql = `INSERT INTO ${def.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
  const info = db.prepare(sql).run(...cols.map((key) => data[key]));
  const row = db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(info.lastInsertRowid);
  audit(req.user.id, `${collection}.create`, collection, row.id, null, stripSensitive(row));

  if (collection === 'announcements' && req.body.broadcast) {
    const users = db.prepare('SELECT id FROM users').all();
    for (const user of users) notify(user.id, row.title, row.body, 'notice', '/notifications');
  }
  if (collection === 'users' && row.id !== req.user.id) {
    notify(row.id, 'Tài khoản đã được tạo', 'Ban quản trị vừa tạo tài khoản cho bạn.', 'account', '/account');
  }
  res.status(201).json({ row: stripSensitive(row) });
});

router.patch('/c/:collection/:id', (req, res) => {
  const def = collectionOf(req);
  const collection = req.params.collection;
  const existing = db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(Number(req.params.id) || -1);
  if (!existing) fail(404, 'Không tìm thấy dữ liệu.');
  const data = buildValues(def, req.body, false);
  applyDerived(collection, { ...existing, ...data });

  if (collection === 'users' && req.body.password) {
    data.password_hash = hashPassword(validatePassword(req.body.password));
  }
  if (collection === 'users' && data.email && data.email !== existing.email) {
    const taken = db.prepare('SELECT id FROM users WHERE email = ? AND id <> ?').get(data.email, existing.id);
    if (taken) fail(409, 'Email này đã được sử dụng.');
  }
  const cols = Object.keys(data);
  if (!cols.length) return res.json({ row: stripSensitive(existing) });
  db.prepare(`UPDATE ${def.table} SET ${cols.map((key) => `${key} = ?`).join(', ')} WHERE id = ?`).run(
    ...cols.map((key) => data[key]),
    existing.id
  );
  const row = db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(existing.id);
  audit(req.user.id, `${collection}.update`, collection, existing.id, stripSensitive(existing), stripSensitive(row));

  if (collection === 'characters') {
    const owner = db.prepare('SELECT id FROM users WHERE id = ?').get(row.user_id);
    if (owner && row.status !== existing.status) {
      notify(
        owner.id,
        row.status === 'approved' ? 'Hồ sơ OC đã được duyệt' : 'Hồ sơ OC cần chỉnh sửa',
        row.status === 'approved'
          ? `Hồ sơ ${row.code} — ${row.name} đã được duyệt và có thể tham gia hoạt động.`
          : `Hồ sơ ${row.code}: ${row.review_note || 'vui lòng kiểm tra lại thông tin.'}`,
        'character',
        `/characters/${row.code}`
      );
    }
  }
  if (collection === 'users' && row.status === 'locked' && existing.status !== 'locked') {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.id);
  }
  res.json({ row: stripSensitive(row) });
});

router.delete('/c/:collection/:id', (req, res) => {
  const def = collectionOf(req);
  const collection = req.params.collection;
  const row = db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(Number(req.params.id) || -1);
  if (!row) fail(404, 'Không tìm thấy dữ liệu.');
  if (collection !== 'achievements') {
    fail(400, 'Dữ liệu quan trọng không được xóa vĩnh viễn. Hãy dùng trạng thái lưu trữ hoặc khóa.');
  }
  db.prepare(`DELETE FROM ${def.table} WHERE id = ?`).run(row.id);
  audit(req.user.id, `${collection}.delete`, collection, row.id, row, null);
  res.json({ ok: true });
});

/* ------------------------------------------------------ review & action --- */

router.post('/characters/:id/review', (req, res) => {
  const character = db.prepare('SELECT * FROM characters WHERE id = ?').get(Number(req.params.id) || -1);
  if (!character) fail(404, 'Không tìm thấy hồ sơ.');
  if (!['admin', 'account_manager'].includes(req.user.role)) fail(403, 'Bạn không có quyền duyệt hồ sơ.');
  const status = ['approved', 'changes', 'pending'].includes(req.body.status) ? req.body.status : null;
  if (!status) fail(400, 'Trạng thái duyệt không hợp lệ.');
  const note = str(req.body.note, { max: 1000, field: 'Ghi chú' });
  db.prepare(
    `UPDATE characters SET status = ?, review_note = ?, approved_at = CASE WHEN ? = 'approved' THEN datetime('now') ELSE approved_at END WHERE id = ?`
  ).run(status, note || null, status, character.id);
  audit(req.user.id, 'character.review', 'characters', character.id, { status: character.status }, { status, note }, note);
  notify(
    character.user_id,
    status === 'approved' ? 'Hồ sơ OC đã được duyệt' : 'Hồ sơ OC cần chỉnh sửa',
    status === 'approved'
      ? `Hồ sơ ${character.code} — ${character.name} đã được duyệt.`
      : `Hồ sơ ${character.code}: ${note || 'vui lòng cập nhật thông tin theo quy chế.'}`,
    'character',
    `/characters/${character.code}`
  );
  res.json({ ok: true });
});

router.post('/teams/:id/review', (req, res) => {
  const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(Number(req.params.id) || -1);
  if (!team) fail(404, 'Không tìm thấy đoàn đội.');
  const status = ['active', 'disbanded', 'pending'].includes(req.body.status) ? req.body.status : null;
  if (!status) fail(400, 'Trạng thái không hợp lệ.');
  const note = str(req.body.note, { max: 1000 });
  db.prepare('UPDATE teams SET status = ?, review_note = ? WHERE id = ?').run(status, note || null, team.id);
  if (status === 'disbanded') {
    db.prepare(`UPDATE team_members SET left_at = datetime('now') WHERE team_id = ? AND left_at IS NULL`).run(team.id);
    db.prepare('UPDATE characters SET team_id = NULL WHERE team_id = ?').run(team.id);
  }
  audit(req.user.id, 'team.review', 'teams', team.id, { status: team.status }, { status, note }, note);
  const members = db.prepare('SELECT user_id FROM characters WHERE id IN (SELECT character_id FROM team_members WHERE team_id = ?)').all(team.id);
  for (const member of members) {
    notify(
      member.user_id,
      status === 'active' ? 'Đoàn đội đã được duyệt' : status === 'disbanded' ? 'Đoàn đội đã giải thể' : 'Đoàn đội cần chỉnh sửa',
      `Đoàn đội ${team.code} — ${team.name}: ${note || 'trạng thái đã được cập nhật.'}`,
      'team',
      `/teams/${team.code}`
    );
  }
  res.json({ ok: true });
});

router.get('/rt', (req, res) => {
  const { page, size, offset } = pageParams(req.query, 25);
  const where = [];
  const args = [];
  if (req.query.q) {
    where.push('(u.code LIKE ? OR u.display_name LIKE ? OR t.reason LIKE ?)');
    args.push(`%${req.query.q}%`, `%${req.query.q}%`, `%${req.query.q}%`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db
    .prepare(`SELECT COUNT(*) AS n FROM rt_transactions t JOIN users u ON u.id = t.user_id ${clause}`)
    .get(...args).n;
  const rows = db
    .prepare(
      `SELECT t.*, u.display_name AS user_name, u.code AS user_code, a.display_name AS actor_name,
              c.name AS character_name
       FROM rt_transactions t JOIN users u ON u.id = t.user_id
       LEFT JOIN users a ON a.id = t.actor_id LEFT JOIN characters c ON c.id = t.character_id
       ${clause} ORDER BY datetime(t.created_at) DESC LIMIT ? OFFSET ?`
    )
    .all(...args, size, offset);
  res.json({ rows, total, page, pageSize: size });
});

router.post('/rt', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.body.user_id) || -1);
  if (!user) fail(404, 'Không tìm thấy tài khoản nhận RT.');
  const amount = int(req.body.amount, { min: -1000000, max: 1000000, field: 'Số RT' });
  if (!amount) fail(400, 'Số RT phải khác 0.');
  const reason = str(req.body.reason, { max: 500, required: true, field: 'Lý do' });
  const characterId = optionalInt(req.body.character_id, { min: 1, max: 1e9 });
  const nextBalance = user.rt_balance + amount;
  if (nextBalance < 0) fail(400, 'Số dư RT không đủ để trừ.');

  db.transaction(() => {
    db.prepare('UPDATE users SET rt_balance = ? WHERE id = ?').run(nextBalance, user.id);
    db.prepare(
      `INSERT INTO rt_transactions (user_id, character_id, amount, kind, reason, actor_id) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(user.id, characterId ?? null, amount, amount > 0 ? 'credit' : 'debit', reason, req.user.id);
  })();

  audit(
    req.user.id,
    'rt.adjust',
    'users',
    user.id,
    { rt_balance: user.rt_balance },
    { rt_balance: nextBalance, amount },
    reason
  );
  notify(
    user.id,
    amount > 0 ? 'Bạn được cộng RT' : 'Bạn bị trừ RT',
    `${amount > 0 ? '+' : ''}${amount} RT — ${reason}`,
    'rt',
    '/account/rt'
  );
  res.status(201).json({ ok: true, balance: nextBalance });
});

router.get('/films/:id/panel', (req, res) => {
  const film = db.prepare('SELECT * FROM films WHERE id = ?').get(Number(req.params.id) || -1);
  if (!film) fail(404, 'Không tìm thấy phim.');
  const registrations = db
    .prepare(
      `SELECT r.*, c.code AS character_code, c.name AS character_name, c.avatar_url, u.display_name AS owner_name
       FROM film_registrations r JOIN characters c ON c.id = r.character_id JOIN users u ON u.id = c.user_id
       WHERE r.film_id = ? ORDER BY datetime(r.created_at)`
    )
    .all(film.id);
  const results = db
    .prepare(
      `SELECT fr.*, c.name AS character_name, c.code AS character_code FROM film_results fr
       JOIN characters c ON c.id = fr.character_id WHERE fr.film_id = ? ORDER BY fr.total_score DESC`
    )
    .all(film.id);
  const runs = db.prepare('SELECT * FROM ng_runs WHERE film_id = ? ORDER BY run_number').all(film.id);
  res.json({ film: { ...film, links: parseJson(film.links, []) }, registrations, results, runs });
});

router.post('/films/:id/registrations/:regId', (req, res) => {
  const film = db.prepare('SELECT * FROM films WHERE id = ?').get(Number(req.params.id) || -1);
  if (!film) fail(404, 'Không tìm thấy phim.');
  const reg = db
    .prepare('SELECT r.*, c.name AS character_name, c.user_id FROM film_registrations r JOIN characters c ON c.id = r.character_id WHERE r.id = ? AND r.film_id = ?')
    .get(Number(req.params.regId) || -1, film.id);
  if (!reg) fail(404, 'Không tìm thấy đăng ký.');
  const status = ['approved', 'rejected', 'cancelled', 'pending'].includes(req.body.status) ? req.body.status : null;
  if (!status) fail(400, 'Trạng thái không hợp lệ.');
  if (status === 'approved') {
    const approved = db
      .prepare(`SELECT COUNT(*) AS n FROM film_registrations WHERE film_id = ? AND status = 'approved' AND id <> ?`)
      .get(film.id, reg.id).n;
    if (film.max_players && approved >= film.max_players) fail(400, 'Phim đã đủ số người tham gia.');
  }
  db.prepare(`UPDATE film_registrations SET status = ?, decided_at = datetime('now'), note = ? WHERE id = ?`).run(
    status,
    str(req.body.note, { max: 500 }) || null,
    reg.id
  );
  audit(req.user.id, 'film.registration.' + status, 'film_registrations', reg.id, { status: reg.status }, { status });
  notify(
    reg.user_id,
    status === 'approved' ? 'Đăng ký phim được duyệt' : status === 'rejected' ? 'Đăng ký phim bị từ chối' : 'Đăng ký phim đã cập nhật',
    `${reg.character_name} — phim ${film.code} (${film.title}): ${status === 'approved' ? 'đã được duyệt.' : req.body.note || status}`,
    'film',
    `/films/${film.code}`
  );
  res.json({ ok: true });
});

router.post('/missions/:id/registrations/:regId', (req, res) => {
  const mission = db.prepare('SELECT * FROM missions WHERE id = ?').get(Number(req.params.id) || -1);
  if (!mission) fail(404, 'Không tìm thấy nhiệm vụ.');
  const reg = db
    .prepare(
      'SELECT r.*, c.name AS character_name, c.user_id FROM mission_registrations r JOIN characters c ON c.id = r.character_id WHERE r.id = ? AND r.mission_id = ?'
    )
    .get(Number(req.params.regId) || -1, mission.id);
  if (!reg) fail(404, 'Không tìm thấy đăng ký.');
  const status = ['approved', 'rejected', 'completed', 'cancelled', 'pending'].includes(req.body.status)
    ? req.body.status
    : null;
  if (!status) fail(400, 'Trạng thái không hợp lệ.');
  const completed = status === 'completed' ? 1 : 0;
  db.prepare(
    `UPDATE mission_registrations SET status = ?, completed = ?, decided_at = datetime('now') WHERE id = ?`
  ).run(status, completed, reg.id);

  if (completed && !reg.reward_granted && mission.reward_rt > 0) {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(reg.user_id);
    if (user) {
      db.transaction(() => {
        db.prepare('UPDATE users SET rt_balance = rt_balance + ? WHERE id = ?').run(mission.reward_rt, user.id);
        db.prepare(
          `INSERT INTO rt_transactions (user_id, character_id, amount, kind, reason, actor_id) VALUES (?, ?, ?, 'mission', ?, ?)`
        ).run(user.id, reg.character_id, mission.reward_rt, `Hoàn thành ${mission.code} — ${mission.title}`, req.user.id);
        db.prepare('UPDATE mission_registrations SET reward_granted = 1 WHERE id = ?').run(reg.id);
      })();
      audit(req.user.id, 'rt.mission_reward', 'users', user.id, { rt_balance: user.rt_balance }, { amount: mission.reward_rt }, mission.code);
      notify(user.id, 'Thưởng nhiệm vụ', `+${mission.reward_rt} RT cho ${mission.title}.`, 'rt', '/account/rt');
    }
  }
  audit(req.user.id, 'mission.registration.' + status, 'mission_registrations', reg.id, { status: reg.status }, { status });
  notify(
    reg.user_id,
    status === 'completed' ? 'Nhiệm vụ hoàn thành' : 'Đăng ký hoạt động đã cập nhật',
    `${mission.code} — ${mission.title}: ${status}`,
    'mission',
    `/missions/${mission.id}`
  );
  res.json({ ok: true });
});

router.post('/films/:id/results', (req, res) => {
  const film = db.prepare('SELECT * FROM films WHERE id = ?').get(Number(req.params.id) || -1);
  if (!film) fail(404, 'Không tìm thấy phim.');
  const character = db.prepare('SELECT * FROM characters WHERE id = ?').get(Number(req.body.character_id) || -1);
  if (!character) fail(404, 'Không tìm thấy nhân vật.');
  const ending = ENDINGS[req.body.ending] ? req.body.ending : null;
  if (!ending) fail(400, 'Loại Ending không hợp lệ.');
  const { total, grade } = computeFilmScore(req.body);
  const reward = Number(film[`reward_${ending}`]) || 0;
  const notes = str(req.body.notes, { max: 2000 });
  const runId = optionalInt(req.body.run_id, { min: 1, max: 1e9 });

  const info = db
    .prepare(
      `INSERT INTO film_results (film_id, character_id, run_id, ending, score_main, score_side, score_clues, score_events, score_finish, total_score, grade, reward_rt, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      film.id,
      character.id,
      runId ?? null,
      ending,
      int(req.body.score_main ?? 0, { min: 0, max: 40 }),
      int(req.body.score_side ?? 0, { min: 0, max: 20 }),
      int(req.body.score_clues ?? 0, { min: 0, max: 15 }),
      int(req.body.score_events ?? 0, { min: 0, max: 15 }),
      int(req.body.score_finish ?? 0, { min: 0, max: 10 }),
      total,
      grade,
      reward,
      notes || null
    );

  if (req.body.grant_reward !== false && reward > 0) {
    const owner = db.prepare('SELECT * FROM users WHERE id = ?').get(character.user_id);
    if (owner) {
      db.transaction(() => {
        db.prepare('UPDATE users SET rt_balance = rt_balance + ? WHERE id = ?').run(reward, owner.id);
        db.prepare(
          `INSERT INTO rt_transactions (user_id, character_id, amount, kind, reason, actor_id) VALUES (?, ?, ?, 'film', ?, ?)`
        ).run(owner.id, character.id, reward, `Kết thúc phim ${film.code} — ${ENDINGS[ending].label}`, req.user.id);
      })();
      notify(
        owner.id,
        'Kết quả phim',
        `${character.name} kết thúc ${film.code} với ${ENDINGS[ending].label}: ${total}/100 (${grade}), +${reward} RT.`,
        'film',
        `/characters/${character.code}`
      );
    }
  }
  audit(req.user.id, 'film.result', 'film_results', info.lastInsertRowid, null, {
    film: film.code,
    character: character.code,
    ending,
    total,
    grade,
  });
  res.status(201).json({ ok: true, total, grade, reward });
});

router.post('/films/:id/ng', (req, res) => {
  const film = db.prepare('SELECT * FROM films WHERE id = ?').get(Number(req.params.id) || -1);
  if (!film) fail(404, 'Không tìm thấy phim.');
  const last = db.prepare('SELECT MAX(run_number) AS n FROM ng_runs WHERE film_id = ?').get(film.id).n ?? 0;
  const reason = str(req.body.reason, { max: 1000, required: true, field: 'Lý do NG' });
  const info = db
    .prepare('INSERT INTO ng_runs (film_id, run_number, started_at, reason, status, notes) VALUES (?, ?, ?, ?, ?, ?)')
    .run(
      film.id,
      last + 1,
      str(req.body.started_at, { max: 40 }) || new Date().toISOString().slice(0, 16),
      reason,
      ['active', 'finished', 'cancelled'].includes(req.body.status) ? req.body.status : 'active',
      str(req.body.notes, { max: 2000 }) || null
    );
  audit(req.user.id, 'film.ng', 'films', film.id, null, { run: last + 1, reason });
  const participants = db
    .prepare('SELECT DISTINCT user_id FROM characters WHERE id IN (SELECT character_id FROM film_registrations WHERE film_id = ?)')
    .all(film.id);
  for (const participant of participants) {
    notify(participant.user_id, 'Phim khởi chạy lại', `${film.code} — ${film.title}: lượt NG #${last + 1}. ${reason}`, 'film', `/films/${film.code}`);
  }
  res.status(201).json({ run: db.prepare('SELECT * FROM ng_runs WHERE id = ?').get(info.lastInsertRowid) });
});

router.patch('/ng/:id', (req, res) => {
  const run = db.prepare('SELECT * FROM ng_runs WHERE id = ?').get(Number(req.params.id) || -1);
  if (!run) fail(404, 'Không tìm thấy lượt NG.');
  const status = ['active', 'finished', 'cancelled'].includes(req.body.status) ? req.body.status : run.status;
  db.prepare('UPDATE ng_runs SET status = ?, notes = ? WHERE id = ?').run(
    status,
    str(req.body.notes ?? run.notes, { max: 2000 }),
    run.id
  );
  audit(req.user.id, 'ng.update', 'ng_runs', run.id, { status: run.status }, { status });
  res.json({ ok: true });
});

router.post('/grant', (req, res) => {
  const type = req.body.type;
  const character = db.prepare('SELECT * FROM characters WHERE id = ?').get(Number(req.body.character_id) || -1);
  if (!character) fail(404, 'Không tìm thấy nhân vật.');
  const note = str(req.body.note, { max: 500 });
  const refId = Number(req.body.ref_id) || 0;
  const map = {
    item: { table: 'character_items', ref: 'items', label: 'Vật phẩm' },
    ability: { table: 'character_abilities', ref: 'abilities', label: 'Dị năng' },
    achievement: { table: 'character_achievements', ref: 'achievements', label: 'Thành tích' },
  };
  const config = map[type];
  if (!config) fail(400, 'Loại dữ liệu không hợp lệ.');
  const ref = db.prepare(`SELECT * FROM ${config.ref} WHERE id = ?`).get(refId);
  if (!ref) fail(404, `Không tìm thấy ${config.label.toLowerCase()}.`);
  const info = db
    .prepare(`INSERT INTO ${config.table} (character_id, ${type}_id, note, granted_by) VALUES (?, ?, ?, ?)`)
    .run(character.id, ref.id, note || null, req.user.id);
  audit(req.user.id, `${type}.grant`, config.table, info.lastInsertRowid, null, {
    character: character.code,
    ref: ref.name,
  });
  notify(
    character.user_id,
    `Nhận ${config.label.toLowerCase()}`,
    `${character.name} được cấp ${config.label.toLowerCase()} "${ref.name}".`,
    'character',
    `/characters/${character.code}`
  );
  res.status(201).json({ ok: true });
});

router.post('/revoke', (req, res) => {
  const type = req.body.type;
  const map = {
    item: 'character_items',
    ability: 'character_abilities',
    achievement: 'character_achievements',
  };
  const table = map[type];
  if (!table) fail(400, 'Loại dữ liệu không hợp lệ.');
  const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(Number(req.body.id) || -1);
  if (!row) fail(404, 'Không tìm thấy bản ghi.');
  db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(row.id);
  audit(req.user.id, `${type}.revoke`, table, row.id, row, null, str(req.body.reason, { max: 500 }));
  res.json({ ok: true });
});

/* ------------------------------------------------------------- support --- */

router.get('/support', (req, res) => {
  const tickets = db
    .prepare(
      `SELECT t.*, u.display_name AS user_name, u.code AS user_code
       FROM support_tickets t JOIN users u ON u.id = t.user_id
       ORDER BY CASE t.status WHEN 'new' THEN 0 WHEN 'processing' THEN 1 ELSE 2 END, datetime(t.created_at) DESC`
    )
    .all();
  const replies = db
    .prepare(
      `SELECT r.*, u.display_name AS author_name, u.role AS author_role FROM support_replies r
       LEFT JOIN users u ON u.id = r.author_id ORDER BY r.created_at`
    )
    .all();
  res.json({ tickets, replies });
});

router.post('/support/:id/reply', (req, res) => {
  const ticket = db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(Number(req.params.id) || -1);
  if (!ticket) fail(404, 'Không tìm thấy yêu cầu.');
  const body = str(req.body.body, { max: 4000, required: true, field: 'Nội dung' });
  db.prepare('INSERT INTO support_replies (ticket_id, author_id, body) VALUES (?, ?, ?)').run(ticket.id, req.user.id, body);
  db.prepare(`UPDATE support_tickets SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
    req.body.close ? 'closed' : 'answered',
    ticket.id
  );
  notify(ticket.user_id, `Phản hồi yêu cầu ${ticket.code}`, body.slice(0, 300), 'support', '/account/support');
  audit(req.user.id, 'support.reply', 'support_tickets', ticket.id, { status: ticket.status }, { status: 'answered' });
  res.json({ ok: true });
});

router.patch('/support/:id', (req, res) => {
  const ticket = db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(Number(req.params.id) || -1);
  if (!ticket) fail(404, 'Không tìm thấy yêu cầu.');
  const status = ['new', 'processing', 'answered', 'closed'].includes(req.body.status) ? req.body.status : null;
  if (!status) fail(400, 'Trạng thái không hợp lệ.');
  db.prepare(`UPDATE support_tickets SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(status, ticket.id);
  audit(req.user.id, 'support.status', 'support_tickets', ticket.id, { status: ticket.status }, { status });
  res.json({ ok: true });
});

/* ---------------------------------------------------------- audit/settings */

router.get('/audit', (req, res) => {
  const { page, size, offset } = pageParams(req.query, 30);
  const where = [];
  const args = [];
  if (req.query.entity) {
    where.push('a.entity = ?');
    args.push(req.query.entity);
  }
  if (req.query.q) {
    where.push('(a.action LIKE ? OR a.reason LIKE ? OR u.code LIKE ? OR u.display_name LIKE ?)');
    const like = `%${req.query.q}%`;
    args.push(like, like, like, like);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db
    .prepare(`SELECT COUNT(*) AS n FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ${clause}`)
    .get(...args).n;
  const rows = db
    .prepare(
      `SELECT a.*, u.display_name AS actor_name, u.code AS actor_code, u.role AS actor_role
       FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
       ${clause} ORDER BY datetime(a.created_at) DESC, a.id DESC LIMIT ? OFFSET ?`
    )
    .all(...args, size, offset);
  res.json({ rows, total, page, pageSize: size });
});

router.put('/settings', (req, res) => {
  if (req.user.role !== 'admin') fail(403, 'Chỉ quản trị viên được đổi cấu hình hệ thống.');
  const allowed = [
    'site_tagline',
    'hero_image',
    'music_url',
    'music_label',
    'ops_status',
    'contact_email',
    'facebook_url',
    'discord_url',
    'version',
  ];
  const before = {};
  for (const key of allowed) {
    if (req.body[key] === undefined) continue;
    before[key] = getSetting(key, '');
    setSetting(key, str(req.body[key], { max: 1000, field: key }));
  }
  audit(req.user.id, 'settings.update', 'settings', 'global', before, req.body);
  res.json({ ok: true });
});

router.get('/backup', (req, res) => {
  if (req.user.role !== 'admin') fail(403, 'Chỉ quản trị viên được tải bản sao lưu.');
  db.pragma('wal_checkpoint(TRUNCATE)');
  audit(req.user.id, 'system.backup', 'settings', 'database', null, { file: 'gha.db' });
  res.download(path.join(DATA_DIR, 'gha.db'), `gha-backup-${new Date().toISOString().slice(0, 10)}.db`);
});

router.post('/users/:id/password', (req, res) => {
  if (!['admin', 'account_manager'].includes(req.user.role)) fail(403, 'Bạn không có quyền đổi mật khẩu.');
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(req.params.id) || -1);
  if (!user) fail(404, 'Không tìm thấy tài khoản.');
  const password = validatePassword(req.body.password);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), user.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
  audit(req.user.id, 'account.admin_reset_password', 'users', user.id, null, { changed: true });
  notify(user.id, 'Mật khẩu đã được đặt lại', 'Ban quản trị vừa đặt lại mật khẩu cho tài khoản của bạn.', 'account');
  res.json({ ok: true });
});

export default router;
