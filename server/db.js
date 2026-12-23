import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.resolve('uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new Database(path.join(DATA_DIR, 'gha.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS codes (
  prefix TEXT PRIMARY KEY,
  last   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  code          TEXT UNIQUE NOT NULL,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name  TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'player',
  status        TEXT NOT NULL DEFAULT 'active',
  avatar_url    TEXT,
  cover_url     TEXT,
  bio           TEXT,
  fb_url        TEXT,
  social_url    TEXT,
  privacy       TEXT NOT NULL DEFAULT 'members',
  rt_balance    INTEGER NOT NULL DEFAULT 0,
  is_sample     INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS teams (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  code                 TEXT UNIQUE NOT NULL,
  name                 TEXT NOT NULL,
  emblem_url           TEXT,
  cover_url            TEXT,
  captain_character_id INTEGER,
  purpose              TEXT,
  founded_at           TEXT,
  status               TEXT NOT NULL DEFAULT 'pending',
  kind                 TEXT NOT NULL DEFAULT 'standard',
  review_note          TEXT,
  is_sample            INTEGER NOT NULL DEFAULT 0,
  created_at           TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS characters (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT UNIQUE NOT NULL,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  age         INTEGER,
  gender      TEXT,
  birthday    TEXT,
  bio         TEXT,
  avatar_url  TEXT,
  cover_url   TEXT,
  fb_url      TEXT,
  privacy     TEXT NOT NULL DEFAULT 'members',
  phy         INTEGER NOT NULL,
  intel       INTEGER NOT NULL,
  luck        INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending',
  review_note TEXT,
  team_id     INTEGER REFERENCES teams(id),
  is_sample   INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  approved_at TEXT,
  updated_at  TEXT
);

CREATE TABLE IF NOT EXISTS team_members (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  team_id      INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  role         TEXT NOT NULL DEFAULT 'member',
  joined_at    TEXT NOT NULL DEFAULT (datetime('now')),
  left_at      TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS team_members_unique ON team_members(team_id, character_id);

CREATE TABLE IF NOT EXISTS films (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  code                 TEXT UNIQUE NOT NULL,
  title                TEXT NOT NULL,
  poster_url           TEXT,
  genre                TEXT,
  difficulty           TEXT,
  min_players          INTEGER DEFAULT 1,
  max_players          INTEGER DEFAULT 8,
  duration_minutes     INTEGER,
  status               TEXT NOT NULL DEFAULT 'preparing',
  registration_opens_at  TEXT,
  registration_closes_at TEXT,
  starts_at            TEXT,
  ends_at              TEXT,
  synopsis             TEXT,
  conditions           TEXT,
  reward_bad           INTEGER,
  reward_normal        INTEGER,
  reward_good          INTEGER,
  reward_hidden        INTEGER,
  hidden_rules         TEXT,
  links                TEXT,
  archived             INTEGER NOT NULL DEFAULT 0,
  is_sample            INTEGER NOT NULL DEFAULT 0,
  created_at           TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS film_registrations (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  film_id      INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  status       TEXT NOT NULL DEFAULT 'pending',
  note         TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  decided_at   TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS film_reg_unique ON film_registrations(film_id, character_id);

CREATE TABLE IF NOT EXISTS film_results (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  film_id      INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  run_id       INTEGER,
  ending       TEXT,
  score_main   INTEGER NOT NULL DEFAULT 0,
  score_side   INTEGER NOT NULL DEFAULT 0,
  score_clues  INTEGER NOT NULL DEFAULT 0,
  score_events INTEGER NOT NULL DEFAULT 0,
  score_finish INTEGER NOT NULL DEFAULT 0,
  total_score  INTEGER NOT NULL DEFAULT 0,
  grade        TEXT,
  reward_rt    INTEGER NOT NULL DEFAULT 0,
  notes        TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS missions (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  code             TEXT UNIQUE NOT NULL,
  kind             TEXT NOT NULL DEFAULT 'mission',
  title            TEXT NOT NULL,
  image_url        TEXT,
  summary          TEXT,
  content          TEXT,
  conditions       TEXT,
  requirements     TEXT,
  starts_at        TEXT,
  ends_at          TEXT,
  reward_rt        INTEGER NOT NULL DEFAULT 0,
  mode             TEXT NOT NULL DEFAULT 'solo',
  max_participants INTEGER,
  status           TEXT NOT NULL DEFAULT 'draft',
  links            TEXT,
  archived         INTEGER NOT NULL DEFAULT 0,
  is_sample        INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS mission_registrations (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  mission_id   INTEGER NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  status       TEXT NOT NULL DEFAULT 'pending',
  completed    INTEGER NOT NULL DEFAULT 0,
  reward_granted INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  decided_at   TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS mission_reg_unique ON mission_registrations(mission_id, character_id);

CREATE TABLE IF NOT EXISTS monsters (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  image_url   TEXT,
  description TEXT,
  origin      TEXT,
  abilities   TEXT,
  appearance  TEXT,
  rules       TEXT,
  s_atk INTEGER NOT NULL DEFAULT 0,
  s_def INTEGER NOT NULL DEFAULT 0,
  s_spd INTEGER NOT NULL DEFAULT 0,
  s_int INTEGER NOT NULL DEFAULT 0,
  s_pow INTEGER NOT NULL DEFAULT 0,
  s_rng INTEGER NOT NULL DEFAULT 0,
  total       INTEGER NOT NULL DEFAULT 0,
  tier        TEXT,
  is_sample   INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  image_url   TEXT,
  description TEXT,
  usage       TEXT,
  conditions  TEXT,
  limits      TEXT,
  duration    TEXT,
  uses        TEXT,
  side_effects TEXT,
  s_effect   INTEGER NOT NULL DEFAULT 0,
  s_range    INTEGER NOT NULL DEFAULT 0,
  s_duration INTEGER NOT NULL DEFAULT 0,
  s_uses     INTEGER NOT NULL DEFAULT 0,
  s_flex     INTEGER NOT NULL DEFAULT 0,
  total      INTEGER NOT NULL DEFAULT 0,
  is_sample  INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS abilities (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  image_url   TEXT,
  description TEXT,
  effect      TEXT,
  activation  TEXT,
  scope       TEXT,
  duration    TEXT,
  cost        TEXT,
  cooldown    TEXT,
  side_effects TEXT,
  limits      TEXT,
  s_power    INTEGER NOT NULL DEFAULT 0,
  s_range    INTEGER NOT NULL DEFAULT 0,
  s_duration INTEGER NOT NULL DEFAULT 0,
  s_control  INTEGER NOT NULL DEFAULT 0,
  s_flex     INTEGER NOT NULL DEFAULT 0,
  total      INTEGER NOT NULL DEFAULT 0,
  is_sample  INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS character_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  item_id      INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  note         TEXT,
  granted_by   INTEGER,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS character_abilities (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  ability_id   INTEGER NOT NULL REFERENCES abilities(id) ON DELETE CASCADE,
  note         TEXT,
  granted_by   INTEGER,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS achievements (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  description TEXT,
  icon        TEXT,
  is_sample   INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS character_achievements (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id   INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  achievement_id INTEGER NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  note           TEXT,
  awarded_by     INTEGER,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ng_runs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  film_id    INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  run_number INTEGER NOT NULL,
  started_at TEXT,
  reason     TEXT,
  status     TEXT NOT NULL DEFAULT 'active',
  notes      TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rt_transactions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  character_id INTEGER,
  amount       INTEGER NOT NULL,
  kind         TEXT NOT NULL DEFAULT 'adjust',
  reason       TEXT,
  actor_id     INTEGER,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT,
  kind       TEXT NOT NULL DEFAULT 'system',
  link       TEXT,
  read_at    TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  code       TEXT UNIQUE NOT NULL,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category   TEXT NOT NULL DEFAULT 'other',
  subject    TEXT NOT NULL,
  body       TEXT,
  status     TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS support_replies (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id  INTEGER NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_id  INTEGER,
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS announcements (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL,
  body       TEXT,
  level      TEXT NOT NULL DEFAULT 'info',
  pinned     INTEGER NOT NULL DEFAULT 0,
  author_id  INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id    INTEGER,
  action      TEXT NOT NULL,
  entity      TEXT NOT NULL,
  entity_id   TEXT,
  before_json TEXT,
  after_json  TEXT,
  reason      TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE INDEX IF NOT EXISTS idx_char_user ON characters(user_id);
CREATE INDEX IF NOT EXISTS idx_rt_user ON rt_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
`);

/** Allocate the next immutable identifier for a prefix (GHA-0001, FILM-001, ...). */
export function allocCode(prefix, width = 4) {
  const next = db.transaction(() => {
    const row = db.prepare('SELECT last FROM codes WHERE prefix = ?').get(prefix);
    const value = (row?.last ?? 0) + 1;
    db.prepare(
      'INSERT INTO codes (prefix, last) VALUES (?, ?) ON CONFLICT(prefix) DO UPDATE SET last = excluded.last'
    ).run(prefix, value);
    return value;
  })();
  return `${prefix}-${String(next).padStart(width, '0')}`;
}

/** Keep the counters in sync when rows were inserted with explicit codes. */
export function syncCodeCounter(prefix, code) {
  const match = String(code || '').match(/(\d+)$/);
  if (!match) return;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return;
  db.prepare(
    `INSERT INTO codes (prefix, last) VALUES (?, ?)
     ON CONFLICT(prefix) DO UPDATE SET last = MAX(last, excluded.last)`
  ).run(prefix, value);
}

export function getSetting(key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function setSetting(key, value) {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value == null ? '' : String(value));
}
