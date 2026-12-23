import { Router } from 'express';
import { db, getSetting } from '../db.js';
import { pageParams, parseJson, isAdminRole, gradeFor } from '../lib.js';

const router = Router();

const shapeFilm = (film) => ({
  ...film,
  links: parseJson(film.links, []),
  hidden_rules: undefined,
  rewards: {
    bad: film.reward_bad,
    normal: film.reward_normal,
    good: film.reward_good,
    hidden: film.reward_hidden,
  },
});

const shapeMission = (mission) => ({
  ...mission,
  links: parseJson(mission.links, []),
});

const participantCount = (filmId) =>
  db.prepare(`SELECT COUNT(*) AS n FROM film_registrations WHERE film_id = ? AND status = 'approved'`).get(filmId).n;

const missionParticipantCount = (missionId) =>
  db
    .prepare(`SELECT COUNT(*) AS n FROM mission_registrations WHERE mission_id = ? AND status IN ('approved','completed')`)
    .get(missionId).n;

/* ----------------------------------------------------------------- home --- */

router.get('/home', (_req, res) => {
  const one = (sql, ...args) => db.prepare(sql).get(...args)?.n ?? 0;

  const stats = {
    players: one(`SELECT COUNT(*) AS n FROM users WHERE status = 'active'`),
    characters: one(`SELECT COUNT(*) AS n FROM characters WHERE status = 'approved'`),
    films: one(`SELECT COUNT(*) AS n FROM films WHERE archived = 0`),
    teams: one(`SELECT COUNT(*) AS n FROM teams WHERE status = 'active'`),
    missions_done: one(`SELECT COUNT(*) AS n FROM mission_registrations WHERE completed = 1`),
    missions_running: one(`SELECT COUNT(*) AS n FROM missions WHERE status IN ('open','running') AND archived = 0`),
    rt_issued: one(`SELECT COALESCE(SUM(amount), 0) AS n FROM rt_transactions WHERE amount > 0`),
    endings: db
      .prepare(`SELECT ending, COUNT(*) AS n FROM film_results WHERE ending IS NOT NULL GROUP BY ending`)
      .all()
      .reduce((acc, row) => ({ ...acc, [row.ending]: row.n }), {}),
    ng_runs: one(`SELECT COUNT(*) AS n FROM ng_runs`),
    entities: one(`SELECT COUNT(*) AS n FROM monsters`),
  };

  const announcements = db
    .prepare(`SELECT * FROM announcements ORDER BY pinned DESC, datetime(created_at) DESC LIMIT 4`)
    .all();

  const films = db
    .prepare(
      `SELECT f.*, (SELECT COUNT(*) FROM film_registrations r WHERE r.film_id = f.id AND r.status = 'approved') AS participants
       FROM films f WHERE f.archived = 0 AND f.status IN ('open','preparing')
       ORDER BY CASE f.status WHEN 'open' THEN 0 ELSE 1 END, datetime(f.created_at) DESC LIMIT 4`
    )
    .all()
    .map(shapeFilm);

  const missions = db
    .prepare(
      `SELECT m.*, (SELECT COUNT(*) FROM mission_registrations r WHERE r.mission_id = m.id AND r.status IN ('approved','completed')) AS participants
       FROM missions m WHERE m.archived = 0 AND m.status IN ('open','running')
       ORDER BY datetime(COALESCE(m.starts_at, m.created_at)) ASC LIMIT 4`
    )
    .all()
    .map(shapeMission);

  const teams = db
    .prepare(
      `SELECT t.*, (SELECT COUNT(*) FROM team_members m WHERE m.team_id = t.id AND m.left_at IS NULL) AS members
       FROM teams t WHERE t.status = 'active' ORDER BY members DESC LIMIT 3`
    )
    .all();

  const achievements = db
    .prepare(
      `SELECT ca.created_at, a.name, a.icon, a.description, c.name AS character_name, c.code AS character_code
       FROM character_achievements ca
       JOIN achievements a ON a.id = ca.achievement_id
       JOIN characters c ON c.id = ca.character_id
       ORDER BY datetime(ca.created_at) DESC LIMIT 4`
    )
    .all();

  const activity = db
    .prepare(
      `SELECT 'character' AS type, c.code AS ref, c.name AS title, c.created_at AS at FROM characters c WHERE c.status = 'approved'
       UNION ALL
       SELECT 'result' AS type, f.code AS ref, f.title AS title, fr.created_at AS at FROM film_results fr JOIN films f ON f.id = fr.film_id
       UNION ALL
       SELECT 'team' AS type, t.code AS ref, t.name AS title, t.created_at AS at FROM teams t WHERE t.status = 'active'
       ORDER BY at DESC LIMIT 6`
    )
    .all();

  res.json({
    stats,
    announcements,
    films,
    missions,
    teams,
    achievements,
    activity,
    system: {
      tagline: getSetting('site_tagline', 'Viết lại đoạn kết trước khi danh đề hiện lên.'),
      hero_image: getSetting('hero_image', ''),
      ops_status: getSetting('ops_status', 'ONLINE'),
      music_url: getSetting('music_url', ''),
      music_label: getSetting('music_label', ''),
      version: getSetting('version', 'v1.0.0'),
      server_time: new Date().toISOString(),
    },
  });
});

router.get('/settings', (_req, res) => {
  const keys = [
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
  res.json(Object.fromEntries(keys.map((key) => [key, getSetting(key, '')])));
});

/* ---------------------------------------------------------------- films --- */

router.get('/films', (req, res) => {
  const { page, size, offset } = pageParams(req.query);
  const where = ['f.archived = ?'];
  const args = [req.query.archived === '1' ? 1 : 0];
  if (req.query.genre) {
    where.push('f.genre = ?');
    args.push(req.query.genre);
  }
  if (req.query.difficulty) {
    where.push('f.difficulty = ?');
    args.push(req.query.difficulty);
  }
  if (req.query.status) {
    where.push('f.status = ?');
    args.push(req.query.status);
  }
  if (req.query.q) {
    where.push('(f.title LIKE ? OR f.code LIKE ? OR f.genre LIKE ?)');
    const like = `%${req.query.q}%`;
    args.push(like, like, like);
  }
  const clause = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS n FROM films f WHERE ${clause}`).get(...args).n;
  const rows = db
    .prepare(
      `SELECT f.*, (SELECT COUNT(*) FROM film_registrations r WHERE r.film_id = f.id AND r.status = 'approved') AS participants,
              (SELECT COUNT(*) FROM film_registrations r WHERE r.film_id = f.id AND r.status = 'pending') AS pending
       FROM films f WHERE ${clause}
       ORDER BY CASE f.status WHEN 'open' THEN 0 WHEN 'running' THEN 1 WHEN 'preparing' THEN 2 ELSE 3 END,
                datetime(f.created_at) DESC
       LIMIT ? OFFSET ?`
    )
    .all(...args, size, offset);
  const genres = db
    .prepare("SELECT DISTINCT genre FROM films WHERE genre IS NOT NULL AND genre <> '' ORDER BY genre")
    .all()
    .map((row) => row.genre);
  res.json({ rows: rows.map(shapeFilm), total, page, pageSize: size, genres });
});

router.get('/films/:code', (req, res) => {
  const film = db.prepare('SELECT * FROM films WHERE code = ? OR id = ?').get(req.params.code, Number(req.params.code) || -1);
  if (!film) return res.status(404).json({ error: 'Không tìm thấy phim.' });
  const participants = db
    .prepare(
      `SELECT r.id AS registration_id, r.status AS registration_status, r.created_at AS registered_at,
              c.id, c.code, c.name, c.avatar_url, u.display_name AS owner_name, t.name AS team_name, t.code AS team_code
       FROM film_registrations r JOIN characters c ON c.id = r.character_id
       LEFT JOIN users u ON u.id = c.user_id LEFT JOIN teams t ON t.id = c.team_id
       WHERE r.film_id = ? AND r.status IN ('approved','pending') ORDER BY r.created_at`
    )
    .all(film.id);
  const results = db
    .prepare(
      `SELECT fr.*, c.name AS character_name, c.code AS character_code, c.avatar_url
       FROM film_results fr JOIN characters c ON c.id = fr.character_id
       WHERE fr.film_id = ? ORDER BY fr.total_score DESC`
    )
    .all(film.id);
  const ngRuns = db
    .prepare('SELECT id, run_number, started_at, reason, status, created_at FROM ng_runs WHERE film_id = ? ORDER BY run_number')
    .all(film.id);

  let myRegistration = null;
  let myCharacter = null;
  if (req.user) {
    myCharacter = db.prepare('SELECT * FROM characters WHERE user_id = ? ORDER BY id LIMIT 1').get(req.user.id) ?? null;
    myRegistration = db
      .prepare(
        `SELECT r.*, c.name AS character_name FROM film_registrations r JOIN characters c ON c.id = r.character_id
         WHERE r.film_id = ? AND c.user_id = ?`
      )
      .get(film.id, req.user.id);
  }

  const payload = shapeFilm(film);
  if (req.user && isAdminRole(req.user.role)) payload.hidden_rules = film.hidden_rules;
  res.json({
    film: payload,
    participants,
    results,
    ng_runs: ngRuns,
    my_registration: myRegistration,
    my_character: myCharacter,
    can_manage: !!req.user && ['admin', 'film_manager'].includes(req.user.role),
  });
});

/* ------------------------------------------------------------- missions --- */

router.get('/missions', (req, res) => {
  const { page, size, offset } = pageParams(req.query);
  const where = ['m.archived = ?'];
  const args = [req.query.archived === '1' ? 1 : 0];
  if (req.query.kind) {
    where.push('m.kind = ?');
    args.push(req.query.kind);
  }
  if (req.query.status) {
    where.push('m.status = ?');
    args.push(req.query.status);
  }
  if (req.query.q) {
    where.push('(m.title LIKE ? OR m.code LIKE ?)');
    const like = `%${req.query.q}%`;
    args.push(like, like);
  }
  const clause = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS n FROM missions m WHERE ${clause}`).get(...args).n;
  const rows = db
    .prepare(
      `SELECT m.*, (SELECT COUNT(*) FROM mission_registrations r WHERE r.mission_id = m.id AND r.status IN ('approved','completed')) AS participants
       FROM missions m WHERE ${clause}
       ORDER BY CASE m.status WHEN 'running' THEN 0 WHEN 'open' THEN 1 ELSE 2 END, datetime(COALESCE(m.starts_at, m.created_at)) DESC
       LIMIT ? OFFSET ?`
    )
    .all(...args, size, offset);
  res.json({ rows: rows.map(shapeMission), total, page, pageSize: size });
});

router.get('/missions/:id', (req, res) => {
  const mission = db.prepare('SELECT * FROM missions WHERE id = ? OR code = ?').get(Number(req.params.id) || -1, req.params.id);
  if (!mission) return res.status(404).json({ error: 'Không tìm thấy nhiệm vụ.' });
  const participants = db
    .prepare(
      `SELECT r.id AS registration_id, r.status, r.completed, r.created_at,
              c.id, c.code, c.name, c.avatar_url
       FROM mission_registrations r JOIN characters c ON c.id = r.character_id
       WHERE r.mission_id = ? ORDER BY r.created_at`
    )
    .all(mission.id);
  let myRegistration = null;
  let myCharacter = null;
  if (req.user) {
    myCharacter = db.prepare('SELECT * FROM characters WHERE user_id = ? ORDER BY id LIMIT 1').get(req.user.id) ?? null;
    myRegistration = db
      .prepare(
        `SELECT r.* FROM mission_registrations r JOIN characters c ON c.id = r.character_id
         WHERE r.mission_id = ? AND c.user_id = ?`
      )
      .get(mission.id, req.user.id);
  }
  res.json({ mission: shapeMission(mission), participants, my_registration: myRegistration, my_character: myCharacter });
});

/* ---------------------------------------------------------------- teams --- */

router.get('/teams', (req, res) => {
  const where = ["t.status IN ('active','pending')"];
  const args = [];
  if (req.query.kind) {
    where.push('t.kind = ?');
    args.push(req.query.kind);
  }
  if (req.query.status) {
    where.length = 0;
    where.push('t.status = ?');
    args.push(req.query.status);
  }
  if (req.query.q) {
    where.push('(t.name LIKE ? OR t.code LIKE ?)');
    const like = `%${req.query.q}%`;
    args.push(like, like);
  }
  const rows = db
    .prepare(
      `SELECT t.*, (SELECT COUNT(*) FROM team_members m WHERE m.team_id = t.id AND m.left_at IS NULL) AS members,
              (SELECT c.name FROM characters c WHERE c.id = t.captain_character_id) AS captain_name,
              (SELECT c.avatar_url FROM characters c WHERE c.id = t.captain_character_id) AS captain_avatar
       FROM teams t WHERE ${where.join(' AND ')}
       ORDER BY CASE t.kind WHEN 'official' THEN 0 ELSE 1 END, members DESC`
    )
    .all(...args);
  res.json({ rows });
});

router.get('/teams/:code', (req, res) => {
  const team = db.prepare('SELECT * FROM teams WHERE code = ? OR id = ?').get(req.params.code, Number(req.params.code) || -1);
  if (!team) return res.status(404).json({ error: 'Không tìm thấy đoàn đội.' });
  const members = db
    .prepare(
      `SELECT m.role, m.joined_at, c.id, c.code, c.name, c.avatar_url, c.phy, c.intel, c.luck, c.status
       FROM team_members m JOIN characters c ON c.id = m.character_id
       WHERE m.team_id = ? AND m.left_at IS NULL ORDER BY CASE m.role WHEN 'captain' THEN 0 ELSE 1 END, c.name`
    )
    .all(team.id);
  const films = db
    .prepare(
      `SELECT DISTINCT f.code, f.title, f.poster_url FROM film_registrations r
       JOIN characters c ON c.id = r.character_id JOIN films f ON f.id = r.film_id
       WHERE c.team_id = ? AND r.status = 'approved' LIMIT 8`
    )
    .all(team.id);
  res.json({ team, members, films });
});

/* ---------------------------------------------------------------- codex --- */

const CODEX = {
  monsters: { table: 'monsters', label: 'Quái vật & thực thể', scoreLabel: 'Tổng điểm', max: 30 },
  items: { table: 'items', label: 'Vật phẩm', scoreLabel: 'Tổng điểm', max: 25 },
  abilities: { table: 'abilities', label: 'Dị năng', scoreLabel: 'Tổng điểm', max: 25 },
};

router.get('/codex/:type', (req, res) => {
  const meta = CODEX[req.params.type];
  if (!meta) return res.status(404).json({ error: 'Kho dữ liệu không tồn tại.' });
  const where = ['1 = 1'];
  const args = [];
  if (req.query.q) {
    where.push('(name LIKE ? OR code LIKE ? OR description LIKE ?)');
    const like = `%${req.query.q}%`;
    args.push(like, like, like);
  }
  const rows = db
    .prepare(`SELECT * FROM ${meta.table} WHERE ${where.join(' AND ')} ORDER BY total DESC, name ASC`)
    .all(...args);
  const counts = Object.fromEntries(
    Object.entries(CODEX).map(([key, value]) => [key, db.prepare(`SELECT COUNT(*) AS n FROM ${value.table}`).get().n])
  );
  res.json({ type: req.params.type, meta: { ...meta, counts }, rows });
});

router.get('/codex/:type/:code', (req, res) => {
  const meta = CODEX[req.params.type];
  if (!meta) return res.status(404).json({ error: 'Kho dữ liệu không tồn tại.' });
  const row = db
    .prepare(`SELECT * FROM ${meta.table} WHERE code = ? OR id = ?`)
    .get(req.params.code, Number(req.params.code) || -1);
  if (!row) return res.status(404).json({ error: 'Không tìm thấy hồ sơ.' });
  res.json({ row, type: req.params.type });
});

/* ---------------------------------------------------------- leaderboard --- */

router.get('/leaderboard', (_req, res) => {
  const films = db
    .prepare(
      `SELECT c.code, c.name, c.avatar_url, COUNT(fr.id) AS value, SUM(CASE WHEN fr.ending IN ('good','hidden') THEN 1 ELSE 0 END) AS strong_endings
       FROM film_results fr JOIN characters c ON c.id = fr.character_id
       GROUP BY c.id ORDER BY value DESC, strong_endings DESC LIMIT 10`
    )
    .all();
  const missions = db
    .prepare(
      `SELECT c.code, c.name, c.avatar_url, COUNT(r.id) AS value
       FROM mission_registrations r JOIN characters c ON c.id = r.character_id
       WHERE r.completed = 1 GROUP BY c.id ORDER BY value DESC LIMIT 10`
    )
    .all();
  const rt = db
    .prepare(
      `SELECT u.code, u.display_name AS name, u.avatar_url, COALESCE(SUM(t.amount), 0) AS value
       FROM rt_transactions t JOIN users u ON u.id = t.user_id
       WHERE t.amount > 0 GROUP BY u.id ORDER BY value DESC LIMIT 10`
    )
    .all();
  const endings = db
    .prepare(
      `SELECT c.code, c.name, c.avatar_url,
              SUM(CASE WHEN fr.ending = 'hidden' THEN 1 ELSE 0 END) AS hidden,
              SUM(CASE WHEN fr.ending = 'good' THEN 1 ELSE 0 END) AS good,
              COUNT(fr.id) AS value
       FROM film_results fr JOIN characters c ON c.id = fr.character_id
       WHERE fr.ending IS NOT NULL GROUP BY c.id
       HAVING hidden + good > 0 ORDER BY hidden DESC, good DESC LIMIT 10`
    )
    .all();
  const events = db
    .prepare(
      `SELECT c.code, c.name, c.avatar_url, COUNT(r.id) AS value
       FROM mission_registrations r JOIN characters c ON c.id = r.character_id JOIN missions m ON m.id = r.mission_id
       WHERE m.kind = 'event' GROUP BY c.id ORDER BY value DESC LIMIT 10`
    )
    .all();
  res.json({ films, missions, rt, endings, events });
});

/* ------------------------------------------------------------- calendar --- */

router.get('/calendar', (_req, res) => {
  const events = [];
  for (const film of db.prepare('SELECT * FROM films WHERE archived = 0').all()) {
    const link = `/films/${film.code}`;
    if (film.registration_opens_at)
      events.push({ kind: 'film', phase: 'Mở đăng ký', title: film.title, ref: film.code, date: film.registration_opens_at, link });
    if (film.registration_closes_at)
      events.push({ kind: 'film', phase: 'Đóng đăng ký', title: film.title, ref: film.code, date: film.registration_closes_at, link });
    if (film.starts_at) events.push({ kind: 'film', phase: 'Bắt đầu', title: film.title, ref: film.code, date: film.starts_at, link });
    if (film.ends_at) events.push({ kind: 'film', phase: 'Kết thúc', title: film.title, ref: film.code, date: film.ends_at, link });
  }
  for (const mission of db.prepare('SELECT * FROM missions WHERE archived = 0').all()) {
    const link = `/missions/${mission.id}`;
    const label = mission.kind === 'event' ? 'Sự kiện' : 'Nhiệm vụ';
    if (mission.starts_at) events.push({ kind: mission.kind, phase: `${label} bắt đầu`, title: mission.title, ref: mission.code, date: mission.starts_at, link });
    if (mission.ends_at) events.push({ kind: mission.kind, phase: `${label} kết thúc`, title: mission.title, ref: mission.code, date: mission.ends_at, link });
  }
  events.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  res.json({ events });
});

/* -------------------------------------------------------------- archive --- */

router.get('/archive', (_req, res) => {
  const films = db
    .prepare(
      `SELECT f.*, (SELECT COUNT(*) FROM film_results r WHERE r.film_id = f.id) AS results
       FROM films f WHERE f.archived = 1 OR f.status IN ('finished','archived') ORDER BY datetime(COALESCE(f.ends_at, f.created_at)) DESC`
    )
    .all()
    .map(shapeFilm);
  const missions = db
    .prepare(
      `SELECT m.*, (SELECT COUNT(*) FROM mission_registrations r WHERE r.mission_id = m.id AND r.completed = 1) AS completed
       FROM missions m WHERE m.archived = 1 OR m.status IN ('finished','archived')
       ORDER BY datetime(COALESCE(m.ends_at, m.created_at)) DESC`
    )
    .all()
    .map(shapeMission);
  res.json({ films, missions });
});

/* ------------------------------------------------------------ reference --- */

router.get('/stats/summary', (_req, res) => {
  const scores = db.prepare('SELECT total_score FROM film_results').all().map((r) => r.total_score);
  const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  res.json({ average_completion: average, grade: gradeFor(average), sample: scores.length });
});

export default router;
