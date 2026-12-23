import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db } from './db.js';
import { fail, isAdminRole } from './lib.js';

export const SESSION_COOKIE = 'gha_session';
const SESSION_DAYS = 30;

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('scrypt$')) return false;
  const [, salt, hash] = stored.split('$');
  const candidate = scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export function validatePassword(password) {
  const value = String(password ?? '');
  if (value.length < 8) fail(400, 'Mật khẩu phải có ít nhất 8 ký tự.');
  if (value.length > 200) fail(400, 'Mật khẩu quá dài.');
  return value;
}

export function createSession(userId, userAgent = '') {
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, user_agent, expires_at) VALUES (?, ?, ?, ?)').run(
    token,
    userId,
    String(userAgent).slice(0, 300),
    expires
  );
  return { token, expires };
}

export function setSessionCookie(res, token, expires) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    path: '/',
    expires: new Date(expires),
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

/** Attaches req.user (fresh row) when a valid session cookie is present. */
export function loadUser(req, _res, next) {
  req.user = null;
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return next();
  const session = db
    .prepare(`SELECT * FROM sessions WHERE token = ? AND expires_at > datetime('now')`)
    .get(token);
  if (!session) return next();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id);
  if (!user || user.status !== 'active') return next();
  req.user = user;
  req.sessionToken = token;
  next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(Object.assign(new Error('Bạn cần đăng nhập để tiếp tục.'), { status: 401 }));
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(Object.assign(new Error('Bạn cần đăng nhập để tiếp tục.'), { status: 401 }));
    if (!roles.includes(req.user.role)) {
      return next(Object.assign(new Error('Bạn không có quyền truy cập chức năng này.'), { status: 403 }));
    }
    next();
  };
}

export function requireAdmin(req, _res, next) {
  if (!req.user) return next(Object.assign(new Error('Bạn cần đăng nhập để tiếp tục.'), { status: 401 }));
  if (!isAdminRole(req.user.role)) {
    return next(Object.assign(new Error('Khu vực điều hành chỉ dành cho quản trị.'), { status: 403 }));
  }
  next();
}

export function purgeExpiredSessions() {
  db.prepare(`DELETE FROM sessions WHERE expires_at <= datetime('now')`).run();
}
