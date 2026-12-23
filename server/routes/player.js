import { Router } from 'express';
import { db, allocCode } from '../db.js';
import { requireAuth } from '../auth.js';
import {
  fail,
  str,
  int,
  optionalInt,
  audit,
  notify,
  notifyAdmins,
  pageParams,
  publicUser,
  isAdminRole,
  parseJson,
} from '../lib.js';

const router = Router();

const MAX_CHARACTERS = 3;

/** Initial stats: three values between 15 and 55 that always total exactly 100. */
function rollStats() {
  for (;;) {
    const phy = 15 + Math.floor(Math.random() * 41);
    const intel = 15 + Math.floor(Math.random() * 41);
    const luck = 100 - phy - intel;
    if (luck >= 15 && luck <= 55) return { phy, intel, luck };
  }
}

function ownCharacter(user, id) {
  const character = db.prepare('SELECT * FROM characters WHERE id = ?').get(Number(id) || -1);
  if (!character) fail(404, 'Không tìm thấy hồ sơ.');
  if (character.user_id !== user.id && !isAdminRole(user.role)) fail(403, 'Bạn không sở hữu hồ sơ này.');
  return character;
}

/* ----------------------------------------------------------- characters --- */

router.get('/me/characters', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT c.*, t.name AS team_name, t.code AS team_code,
              (SELECT COUNT(*) FROM film_registrations r WHERE r.character_id = c.id AND r.status = 'approved') AS film_count,
              (SELECT COUNT(*) FROM mission_registrations r WHERE r.character_id = c.id AND r.completed = 1) AS mission_count
       FROM characters c LEFT JOIN teams t ON t.id = c.team_id
       WHERE c.user_id = ? ORDER BY c.id`
    )
    .all(req.user.id);
  res.json({ rows, slots: MAX_CHARACTERS });
});

router.post('/characters', requireAuth, (req, res) => {
  const count = db.prepare('SELECT COUNT(*) AS n FROM characters WHERE user_id = ?').get(req.user.id).n;
  if (count >= MAX_CHARACTERS) fail(400, `Mỗi người chơi chỉ được tạo tối đa ${MAX_CHARACTERS} hồ sơ OC.`);

  const name = str(req.body.name, { max: 80, required: true, field: 'Tên nhân vật' });
  const stats = rollStats();
  const code = allocCode('OC', 4);
  const info = db
    .prepare(
      `INSERT INTO characters (code, user_id, name, age, gender, birthday, bio, avatar_url, cover_url, fb_url, privacy, phy, intel, luck)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      code,
      req.user.id,
      name,
      optionalInt(req.body.age, { min: 0, max: 9999, field: 'Tuổi' }),
      str(req.body.gender, { max: 40, field: 'Giới tính' }),
      str(req.body.birthday, { max: 40, field: 'Ngày sinh' }),
      str(req.body.bio, { max: 20000, field: 'Tiểu sử' }),
      str(req.body.avatar_url, { max: 500 }),
      str(req.body.cover_url, { max: 500 }),
      str(req.body.fb_url, { max: 300, field: 'Facebook' }),
      ['public', 'members', 'private'].includes(req.body.privacy) ? req.body.privacy : 'members',
      stats.phy,
      stats.intel,
      stats.luck
    );
  const character = db.prepare('SELECT * FROM characters WHERE id = ?').get(info.lastInsertRowid);

  audit(req.user.id, 'character.create', 'characters', character.id, null, {
    code,
    name,
    stats,
  });
  notify(
    req.user.id,
    'Hồ sơ đã được gửi duyệt',
    `Hồ sơ ${code} — ${name} đang chờ ban quản trị xét duyệt. Chỉ số khởi đầu đã được hệ thống phân bổ ngẫu nhiên.`,
    'character',
    `/characters/${code}`
  );
  notifyAdmins('Hồ sơ OC mới', `${name} (${code}) vừa được tạo và đang chờ duyệt.`, 'character', '/admin?tab=characters');

  res.status(201).json({ character });
});

router.patch('/characters/:id', requireAuth, (req, res) => {
  const character = ownCharacter(req.user, req.params.id);
  const before = { ...character };
  const importantChanged =
    (req.body.name !== undefined && String(req.body.name).trim() !== character.name) ||
    (req.body.bio !== undefined && String(req.body.bio) !== (character.bio ?? '')) ||
    (req.body.avatar_url !== undefined && String(req.body.avatar_url) !== (character.avatar_url ?? ''));

  const next = {
    name: str(req.body.name ?? character.name, { max: 80, required: true, field: 'Tên nhân vật' }),
    age: optionalInt(req.body.age ?? character.age, { min: 0, max: 9999, field: 'Tuổi' }),
    gender: str(req.body.gender ?? character.gender, { max: 40 }),
    birthday: str(req.body.birthday ?? character.birthday, { max: 40 }),
    bio: str(req.body.bio ?? character.bio, { max: 20000 }),
    avatar_url: str(req.body.avatar_url ?? character.avatar_url, { max: 500 }),
    cover_url: str(req.body.cover_url ?? character.cover_url, { max: 500 }),
    fb_url: str(req.body.fb_url ?? character.fb_url, { max: 300 }),
    privacy: ['public', 'members', 'private'].includes(req.body.privacy)
      ? req.body.privacy
      : character.privacy,
  };

  db.prepare(
    `UPDATE characters SET name = ?, age = ?, gender = ?, birthday = ?, bio = ?, avatar_url = ?, cover_url = ?,
       fb_url = ?, privacy = ?, status = ?, review_note = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(
    next.name,
    next.age,
    next.gender,
    next.birthday,
    next.bio,
    next.avatar_url,
    next.cover_url,
    next.fb_url,
    next.privacy,
    importantChanged ? 'pending' : character.status,
    importantChanged ? null : character.review_note,
    character.id
  );

  audit(req.user.id, 'character.update', 'characters', character.id, before, next);
  if (importantChanged) {
    notifyAdmins(
      'Hồ sơ OC cần duyệt lại',
      `${next.name} (${character.code}) vừa cập nhật thông tin quan trọng.`,
      'character',
      '/admin?tab=characters'
    );
  }
  res.json({ character: db.prepare('SELECT * FROM characters WHERE id = ?').get(character.id) });
});

router.get('/characters', (req, res) => {
  const { page, size, offset } = pageParams(req.query, 24);
  const where = ["c.status = 'approved'", "c.privacy <> 'private'"];
  const args = [];
  if (req.query.q) {
    where.push('(c.name LIKE ? OR c.code LIKE ?)');
    const like = `%${req.query.q}%`;
    args.push(like, like);
  }
  if (req.query.team) {
    where.push('c.team_id = ?');
    args.push(Number(req.query.team));
  }
  const clause = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS n FROM characters c WHERE ${clause}`).get(...args).n;
  const rows = db
    .prepare(
      `SELECT c.id, c.code, c.name, c.age, c.gender, c.avatar_url, c.phy, c.intel, c.luck, c.created_at,
              t.name AS team_name, t.code AS team_code,
              (SELECT COUNT(*) FROM film_results r WHERE r.character_id = c.id) AS film_count,
              (SELECT COUNT(*) FROM mission_registrations r WHERE r.character_id = c.id AND r.completed = 1) AS mission_count
       FROM characters c LEFT JOIN teams t ON t.id = c.team_id
       WHERE ${clause} ORDER BY c.id DESC LIMIT ? OFFSET ?`
    )
    .all(...args, size, offset);
  res.json({ rows, total, page, pageSize: size });
});

router.get('/characters/:code', (req, res) => {
  const character = db
    .prepare('SELECT * FROM characters WHERE code = ? OR id = ?')
    .get(req.params.code, Number(req.params.code) || -1);
  if (!character) return res.status(404).json({ error: 'Không tìm thấy hồ sơ.' });

  const owner = db.prepare('SELECT * FROM users WHERE id = ?').get(character.user_id);
  const privileged = req.user && (req.user.id === character.user_id || isAdminRole(req.user.role));
  const scope = character.privacy;
  if (!privileged) {
    if (scope === 'private') return res.status(403).json({ error: 'Hồ sơ này đang ở chế độ riêng tư.' });
    if (scope === 'members' && !req.user) return res.status(401).json({ error: 'Đăng nhập để xem hồ sơ thành viên.' });
    if (character.status !== 'approved') return res.status(403).json({ error: 'Hồ sơ chưa được duyệt.' });
  }

  const team = character.team_id
    ? db.prepare('SELECT * FROM teams WHERE id = ?').get(character.team_id)
    : null;
  const films = db
    .prepare(
      `SELECT f.code, f.title, f.poster_url, f.genre, f.difficulty, f.status,
              r.ending, r.total_score, r.grade, r.reward_rt, r.created_at AS played_at
       FROM film_results r JOIN films f ON f.id = r.film_id WHERE r.character_id = ?
       UNION ALL
       SELECT f.code, f.title, f.poster_url, f.genre, f.difficulty, f.status,
              NULL, NULL, NULL, NULL, fr.created_at
       FROM film_registrations fr JOIN films f ON f.id = fr.film_id
       WHERE fr.character_id = ? AND fr.status = 'approved'
         AND f.id NOT IN (SELECT film_id FROM film_results WHERE character_id = ?)
       ORDER BY played_at DESC`
    )
    .all(character.id, character.id, character.id);
  const missions = db
    .prepare(
      `SELECT m.id, m.code, m.title, m.kind, m.image_url, m.reward_rt, r.status, r.completed, r.created_at
       FROM mission_registrations r JOIN missions m ON m.id = r.mission_id
       WHERE r.character_id = ? ORDER BY r.created_at DESC`
    )
    .all(character.id);
  const achievements = db
    .prepare(
      `SELECT a.code, a.name, a.description, a.icon, ca.note, ca.created_at
       FROM character_achievements ca JOIN achievements a ON a.id = ca.achievement_id
       WHERE ca.character_id = ? ORDER BY ca.created_at DESC`
    )
    .all(character.id);
  const items = db
    .prepare(
      `SELECT i.code, i.name, i.image_url, i.description, i.total, ci.note, ci.created_at
       FROM character_items ci JOIN items i ON i.id = ci.item_id WHERE ci.character_id = ? ORDER BY ci.created_at DESC`
    )
    .all(character.id);
  const abilities = db
    .prepare(
      `SELECT a.code, a.name, a.image_url, a.description, a.total, ca.note, ca.created_at
       FROM character_abilities ca JOIN abilities a ON a.id = ca.ability_id WHERE ca.character_id = ? ORDER BY ca.created_at DESC`
    )
    .all(character.id);

  res.json({
    character,
    owner: publicUser(owner),
    team,
    films,
    missions,
    achievements,
    items,
    abilities,
    privileged,
  });
});

/* ------------------------------------------------------------------- RT --- */

router.get('/me/rt', requireAuth, (req, res) => {
  const { size, offset } = pageParams(req.query, 20);
  const rows = db
    .prepare(
      `SELECT t.*, c.name AS character_name, c.code AS character_code, u.display_name AS actor_name
       FROM rt_transactions t
       LEFT JOIN characters c ON c.id = t.character_id
       LEFT JOIN users u ON u.id = t.actor_id
       WHERE t.user_id = ? ORDER BY datetime(t.created_at) DESC LIMIT ? OFFSET ?`
    )
    .all(req.user.id, size, offset);
  const totals = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0) AS received,
              COALESCE(SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END), 0) AS spent,
              COUNT(*) AS entries
       FROM rt_transactions WHERE user_id = ?`
    )
    .get(req.user.id);
  const monthly = db
    .prepare(
      `SELECT substr(created_at, 1, 7) AS month, COALESCE(SUM(amount), 0) AS net
       FROM rt_transactions WHERE user_id = ? GROUP BY month ORDER BY month DESC LIMIT 6`
    )
    .all(req.user.id)
    .reverse();
  res.json({ balance: req.user.rt_balance, transactions: rows, totals, monthly });
});

/* -------------------------------------------------------- notifications --- */

router.get('/me/notifications', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY datetime(created_at) DESC LIMIT 100')
    .all(req.user.id);
  res.json({ rows, unread: rows.filter((r) => !r.read_at).length });
});

router.post('/me/notifications/read', requireAuth, (req, res) => {
  if (req.body.all) {
    db.prepare(`UPDATE notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL`).run(req.user.id);
  } else {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number).filter(Number.isFinite) : [];
    const stmt = db.prepare(`UPDATE notifications SET read_at = datetime('now') WHERE id = ? AND user_id = ?`);
    for (const id of ids) stmt.run(id, req.user.id);
  }
  res.json({ ok: true });
});

/* --------------------------------------------------------------- support --- */

const TICKET_CATEGORIES = ['complaint', 'bug', 'rt', 'account', 'other'];

router.get('/me/support', requireAuth, (req, res) => {
  const tickets = db
    .prepare('SELECT * FROM support_tickets WHERE user_id = ? ORDER BY datetime(created_at) DESC')
    .all(req.user.id);
  const replies = db
    .prepare(
      `SELECT r.*, u.display_name AS author_name FROM support_replies r
       LEFT JOIN users u ON u.id = r.author_id
       WHERE r.ticket_id IN (SELECT id FROM support_tickets WHERE user_id = ?) ORDER BY r.created_at`
    )
    .all(req.user.id);
  res.json({ tickets, replies });
});

router.post('/me/support', requireAuth, (req, res) => {
  const subject = str(req.body.subject, { max: 160, required: true, field: 'Tiêu đề' });
  const body = str(req.body.body, { max: 4000, required: true, field: 'Nội dung' });
  const category = TICKET_CATEGORIES.includes(req.body.category) ? req.body.category : 'other';
  const code = allocCode('SUP', 4);
  const info = db
    .prepare('INSERT INTO support_tickets (code, user_id, category, subject, body) VALUES (?, ?, ?, ?, ?)')
    .run(code, req.user.id, category, subject, body);
  audit(req.user.id, 'support.create', 'support_tickets', info.lastInsertRowid, null, { code, subject });
  notifyAdmins('Yêu cầu hỗ trợ mới', `${req.user.display_name}: ${subject}`, 'support', '/admin?tab=support');
  res.status(201).json({ ticket: db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(info.lastInsertRowid) });
});

router.post('/me/support/:id/reply', requireAuth, (req, res) => {
  const ticket = db.prepare('SELECT * FROM support_tickets WHERE id = ? AND user_id = ?').get(Number(req.params.id) || -1, req.user.id);
  if (!ticket) fail(404, 'Không tìm thấy yêu cầu.');
  if (ticket.status === 'closed') fail(400, 'Yêu cầu này đã đóng.');
  const body = str(req.body.body, { max: 4000, required: true, field: 'Nội dung' });
  db.prepare('INSERT INTO support_replies (ticket_id, author_id, body) VALUES (?, ?, ?)').run(ticket.id, req.user.id, body);
  db.prepare(`UPDATE support_tickets SET status = 'processing', updated_at = datetime('now') WHERE id = ?`).run(ticket.id);
  notifyAdmins('Phản hồi hỗ trợ', `${req.user.display_name} vừa trả lời yêu cầu ${ticket.code}.`, 'support', '/admin?tab=support');
  res.json({ ok: true });
});

/* --------------------------------------------------- film / mission join --- */

router.post('/films/:id/register', requireAuth, (req, res) => {
  const film = db.prepare('SELECT * FROM films WHERE id = ?').get(Number(req.params.id) || -1);
  if (!film) fail(404, 'Không tìm thấy phim.');
  if (film.archived) fail(400, 'Phim đã được lưu trữ.');
  if (film.status !== 'open') fail(400, 'Phim hiện không mở đăng ký.');
  if (film.registration_closes_at && new Date(film.registration_closes_at) < new Date()) {
    fail(400, 'Đã hết thời hạn đăng ký.');
  }
  const character = ownCharacter(req.user, req.body.character_id);
  if (character.status !== 'approved') fail(400, 'Hồ sơ của bạn chưa được duyệt.');
  const approved = db
    .prepare(`SELECT COUNT(*) AS n FROM film_registrations WHERE film_id = ? AND status = 'approved'`)
    .get(film.id).n;
  if (film.max_players && approved >= film.max_players) fail(400, 'Phim đã đủ số người tham gia.');

  const existing = db
    .prepare('SELECT * FROM film_registrations WHERE film_id = ? AND character_id = ?')
    .get(film.id, character.id);
  if (existing && existing.status !== 'cancelled') fail(409, 'Bạn đã đăng ký phim này.');

  if (existing) {
    db.prepare(`UPDATE film_registrations SET status = 'pending', created_at = datetime('now'), decided_at = NULL WHERE id = ?`).run(existing.id);
  } else {
    db.prepare('INSERT INTO film_registrations (film_id, character_id) VALUES (?, ?)').run(film.id, character.id);
  }
  audit(req.user.id, 'film.register', 'films', film.id, null, { character: character.code });
  notify(
    req.user.id,
    'Đã gửi đăng ký phim',
    `Hồ sơ ${character.name} đã đăng ký phim ${film.code} — ${film.title}. Vui lòng chờ duyệt.`,
    'film',
    `/films/${film.code}`
  );
  notifyAdmins('Đăng ký phim mới', `${character.name} đăng ký ${film.code}.`, 'film', `/admin?tab=film-registrations`);
  res.status(201).json({ ok: true });
});

router.delete('/films/:id/register', requireAuth, (req, res) => {
  const film = db.prepare('SELECT * FROM films WHERE id = ?').get(Number(req.params.id) || -1);
  if (!film) fail(404, 'Không tìm thấy phim.');
  if (['running', 'finished', 'archived'].includes(film.status)) fail(400, 'Phim đã bắt đầu, không thể hủy đăng ký.');
  const reg = db
    .prepare(
      `SELECT r.* FROM film_registrations r JOIN characters c ON c.id = r.character_id
       WHERE r.film_id = ? AND c.user_id = ? AND r.status IN ('pending','approved')`
    )
    .get(film.id, req.user.id);
  if (!reg) fail(404, 'Bạn chưa đăng ký phim này.');
  db.prepare(`UPDATE film_registrations SET status = 'cancelled', decided_at = datetime('now') WHERE id = ?`).run(reg.id);
  audit(req.user.id, 'film.cancel', 'films', film.id, { status: reg.status }, { status: 'cancelled' });
  res.json({ ok: true });
});

router.post('/missions/:id/register', requireAuth, (req, res) => {
  const mission = db.prepare('SELECT * FROM missions WHERE id = ?').get(Number(req.params.id) || -1);
  if (!mission) fail(404, 'Không tìm thấy nhiệm vụ.');
  if (mission.archived) fail(400, 'Hoạt động đã được lưu trữ.');
  if (mission.status !== 'open') fail(400, 'Hoạt động hiện không mở đăng ký.');
  const character = ownCharacter(req.user, req.body.character_id);
  if (character.status !== 'approved') fail(400, 'Hồ sơ của bạn chưa được duyệt.');
  if (mission.max_participants) {
    const joined = missionParticipantCount(mission.id);
    if (joined >= mission.max_participants) fail(400, 'Hoạt động đã đủ số người tham gia.');
  }
  const existing = db
    .prepare('SELECT * FROM mission_registrations WHERE mission_id = ? AND character_id = ?')
    .get(mission.id, character.id);
  if (existing && existing.status !== 'cancelled') fail(409, 'Bạn đã đăng ký hoạt động này.');
  if (existing) {
    db.prepare(`UPDATE mission_registrations SET status = 'pending', created_at = datetime('now'), decided_at = NULL WHERE id = ?`).run(existing.id);
  } else {
    db.prepare('INSERT INTO mission_registrations (mission_id, character_id) VALUES (?, ?)').run(mission.id, character.id);
  }
  audit(req.user.id, 'mission.register', 'missions', mission.id, null, { character: character.code });
  notify(
    req.user.id,
    'Đã gửi đăng ký hoạt động',
    `Hồ sơ ${character.name} đã đăng ký ${mission.code} — ${mission.title}.`,
    'mission',
    `/missions/${mission.id}`
  );
  notifyAdmins('Đăng ký hoạt động mới', `${character.name} đăng ký ${mission.code}.`, 'mission', '/admin?tab=missions');
  res.status(201).json({ ok: true });
});

router.delete('/missions/:id/register', requireAuth, (req, res) => {
  const mission = db.prepare('SELECT * FROM missions WHERE id = ?').get(Number(req.params.id) || -1);
  if (!mission) fail(404, 'Không tìm thấy nhiệm vụ.');
  if (['running', 'finished', 'archived'].includes(mission.status)) fail(400, 'Hoạt động đã bắt đầu.');
  const reg = db
    .prepare(
      `SELECT r.* FROM mission_registrations r JOIN characters c ON c.id = r.character_id
       WHERE r.mission_id = ? AND c.user_id = ? AND r.status IN ('pending','approved')`
    )
    .get(mission.id, req.user.id);
  if (!reg) fail(404, 'Bạn chưa đăng ký hoạt động này.');
  db.prepare(`UPDATE mission_registrations SET status = 'cancelled', decided_at = datetime('now') WHERE id = ?`).run(reg.id);
  audit(req.user.id, 'mission.cancel', 'missions', mission.id, { status: reg.status }, { status: 'cancelled' });
  res.json({ ok: true });
});

function missionParticipantCount(missionId) {
  return db
    .prepare(`SELECT COUNT(*) AS n FROM mission_registrations WHERE mission_id = ? AND status IN ('approved','completed')`)
    .get(missionId).n;
}

/* ----------------------------------------------------------------- teams --- */

router.post('/teams', requireAuth, (req, res) => {
  const name = str(req.body.name, { max: 80, required: true, field: 'Tên đoàn đội' });
  const captain = ownCharacter(req.user, req.body.captain_character_id);
  if (captain.status !== 'approved') fail(400, 'Đội trưởng phải có hồ sơ đã được duyệt.');
  if (captain.team_id) fail(400, 'Nhân vật này đã thuộc một đoàn đội.');
  const code = allocCode('TEAM', 3);
  const info = db
    .prepare(
      `INSERT INTO teams (code, name, emblem_url, cover_url, purpose, founded_at, status, kind, captain_character_id)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
    )
    .run(
      code,
      name,
      str(req.body.emblem_url, { max: 500 }),
      str(req.body.cover_url, { max: 500 }),
      str(req.body.purpose, { max: 2000, field: 'Mục đích' }),
      str(req.body.founded_at, { max: 40 }),
      req.body.kind === 'official' ? 'official' : 'standard',
      captain.id
    );
  const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(info.lastInsertRowid);
  db.prepare('INSERT INTO team_members (team_id, character_id, role) VALUES (?, ?, ?)').run(team.id, captain.id, 'captain');
  db.prepare('UPDATE characters SET team_id = ? WHERE id = ?').run(team.id, captain.id);
  audit(req.user.id, 'team.create', 'teams', team.id, null, { code, name });
  notifyAdmins('Đoàn đội mới', `${name} (${code}) đang chờ duyệt.`, 'team', '/admin?tab=teams');
  res.status(201).json({ team });
});

export default router;
