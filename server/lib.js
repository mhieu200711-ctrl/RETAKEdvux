import { db } from './db.js';

/* ---------------------------------------------------------------- roles --- */

export const ADMIN_ROLES = ['admin', 'film_manager', 'mission_manager', 'account_manager', 'data_manager'];

export const ROLE_LABELS = {
  player: 'Người chơi',
  admin: 'Quản trị viên',
  film_manager: 'Quản lý phim',
  mission_manager: 'Quản lý nhiệm vụ',
  account_manager: 'Quản lý tài khoản',
  data_manager: 'Quản lý dữ liệu',
};

export const isAdminRole = (role) => ADMIN_ROLES.includes(role);

/* -------------------------------------------------------------- helpers --- */

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const fail = (status, message) => {
  throw new HttpError(status, message);
};

export function str(value, { max = 5000, required = false, field = 'Trường' } = {}) {
  if (value == null) value = '';
  const text = String(value).trim();
  if (required && !text) fail(400, `${field} không được để trống.`);
  if (text.length > max) fail(400, `${field} vượt quá ${max} ký tự.`);
  return text;
}

export function int(value, { min = 0, max = 1000000, fallback = 0, field = 'Giá trị' } = {}) {
  if (value === '' || value == null) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) fail(400, `${field} phải là số.`);
  const rounded = Math.round(n);
  if (rounded < min || rounded > max) fail(400, `${field} phải trong khoảng ${min}–${max}.`);
  return rounded;
}

export function optionalInt(value, opts = {}) {
  if (value === '' || value == null) return null;
  return int(value, opts);
}

export function pick(obj, keys) {
  const out = {};
  for (const key of keys) if (obj[key] !== undefined) out[key] = obj[key];
  return out;
}

export function parseJson(value, fallback = null) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function pageParams(query, defaultSize = 12) {
  const page = Math.max(1, Number(query.page) || 1);
  const size = Math.min(60, Math.max(1, Number(query.pageSize) || defaultSize));
  return { page, size, offset: (page - 1) * size };
}

/* ---------------------------------------------------------------- audit --- */

export function audit(actorId, action, entity, entityId, before, after, reason = null) {
  db.prepare(
    `INSERT INTO audit_log (actor_id, action, entity, entity_id, before_json, after_json, reason)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    actorId ?? null,
    action,
    entity,
    entityId == null ? null : String(entityId),
    before ? JSON.stringify(before) : null,
    after ? JSON.stringify(after) : null,
    reason
  );
}

export function notify(userId, title, body, kind = 'system', link = null) {
  if (!userId) return;
  db.prepare(
    'INSERT INTO notifications (user_id, title, body, kind, link) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, title, body ?? null, kind, link);
}

export function notifyAdmins(title, body, kind = 'system', link = null) {
  const rows = db.prepare(`SELECT id FROM users WHERE role IN (${ADMIN_ROLES.map(() => '?').join(',')})`).all(...ADMIN_ROLES);
  for (const row of rows) notify(row.id, title, body, kind, link);
}

/* -------------------------------------------------------------- scoring --- */

export const GRADE_SCALE = [
  { min: 100, label: 'Hoàn hảo' },
  { min: 80, label: 'Rất cao' },
  { min: 60, label: 'Cao' },
  { min: 40, label: 'Trung bình' },
  { min: 20, label: 'Thấp' },
  { min: 0, label: 'Rất thấp' },
];

export const gradeFor = (score) => GRADE_SCALE.find((g) => score >= g.min)?.label ?? 'Rất thấp';

export const MONSTER_TIERS = [
  { min: 26, label: 'Đặc biệt nguy hiểm' },
  { min: 21, label: 'Rất cao' },
  { min: 16, label: 'Cao' },
  { min: 11, label: 'Trung bình' },
  { min: 6, label: 'Thấp' },
  { min: 0, label: 'Không đáng kể' },
];

export const monsterTier = (total) => MONSTER_TIERS.find((t) => total >= t.min)?.label ?? 'Không đáng kể';

export const FILM_CRITERIA = [
  { key: 'score_main', label: 'Nhiệm vụ chính', max: 40 },
  { key: 'score_side', label: 'Nhiệm vụ phụ', max: 20 },
  { key: 'score_clues', label: 'Khám phá manh mối và bí mật', max: 15 },
  { key: 'score_events', label: 'Xử lý sự kiện quan trọng', max: 15 },
  { key: 'score_finish', label: 'Điều kiện kết thúc', max: 10 },
];

export function computeFilmScore(input) {
  let total = 0;
  for (const criterion of FILM_CRITERIA) {
    const value = int(input[criterion.key] ?? 0, {
      min: 0,
      max: criterion.max,
      field: criterion.label,
    });
    total += value;
  }
  return { total, grade: gradeFor(total) };
}

export const ENDINGS = {
  bad: { label: 'Bad Ending', tone: 'danger' },
  normal: { label: 'Normal Ending', tone: 'muted' },
  good: { label: 'Good Ending', tone: 'ok' },
  hidden: { label: 'Hidden Ending', tone: 'violet' },
};

/* ----------------------------------------------------------------- misc --- */

export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    display_name: row.display_name,
    role: row.role,
    avatar_url: row.avatar_url,
    cover_url: row.cover_url,
    bio: row.bio,
    fb_url: row.fb_url,
    social_url: row.social_url,
    privacy: row.privacy,
    rt_balance: row.rt_balance,
    created_at: row.created_at,
  };
}

export function selfUser(row) {
  if (!row) return null;
  return {
    ...publicUser(row),
    email: row.email,
    status: row.status,
    last_login_at: row.last_login_at,
  };
}

export function toBool(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}
