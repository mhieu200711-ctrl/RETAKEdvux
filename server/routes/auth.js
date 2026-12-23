import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { db, allocCode } from '../db.js';
import {
  createSession,
  setSessionCookie,
  clearSessionCookie,
  hashPassword,
  verifyPassword,
  validatePassword,
  requireAuth,
} from '../auth.js';
import { fail, str, audit, notify, notifyAdmins, selfUser, publicUser } from '../lib.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function characterOf(userId) {
  return db
    .prepare('SELECT * FROM characters WHERE user_id = ? ORDER BY id LIMIT 1')
    .get(userId);
}

function sessionPayload(user) {
  const unread = db
    .prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL')
    .get(user.id).n;
  return {
    user: selfUser(user),
    character: characterOf(user.id) ?? null,
    unread_notifications: unread,
  };
}

router.post('/register', (req, res) => {
  const email = str(req.body.email, { max: 190, required: true, field: 'Email' }).toLowerCase();
  if (!EMAIL_RE.test(email)) fail(400, 'Email không hợp lệ.');
  const displayName = str(req.body.display_name, { max: 80, required: true, field: 'Tên hiển thị' });
  const password = validatePassword(req.body.password);

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) fail(409, 'Email này đã được đăng ký.');

  const code = allocCode('GHA', 4);
  const info = db
    .prepare('INSERT INTO users (code, email, password_hash, display_name) VALUES (?, ?, ?, ?)')
    .run(code, email, hashPassword(password), displayName);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);

  audit(user.id, 'account.register', 'users', user.id, null, { code, email });
  notify(
    user.id,
    'Chào mừng đến với GHA // RETAKE',
    'Tài khoản của bạn đã được khởi tạo. Hãy tạo hồ sơ diễn viên để bắt đầu.',
    'account',
    '/account/character'
  );
  notifyAdmins('Tài khoản mới', `${displayName} (${code}) vừa đăng ký.`, 'account', '/admin?tab=users');

  const session = createSession(user.id, req.headers['user-agent']);
  setSessionCookie(res, session.token, session.expires);
  res.status(201).json(sessionPayload(user));
});

router.post('/login', (req, res) => {
  const email = str(req.body.email, { max: 190, required: true, field: 'Email' }).toLowerCase();
  const password = String(req.body.password ?? '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    fail(401, 'Email hoặc mật khẩu không đúng.');
  }
  if (user.status !== 'active') fail(403, 'Tài khoản đã bị khóa. Vui lòng liên hệ ban quản trị.');

  db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(user.id);
  const session = createSession(user.id, req.headers['user-agent']);
  setSessionCookie(res, session.token, session.expires);
  res.json(sessionPayload(user));
});

router.post('/logout', (req, res) => {
  if (req.sessionToken) db.prepare('DELETE FROM sessions WHERE token = ?').run(req.sessionToken);
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.post('/logout-all', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token <> ?').run(req.user.id, req.sessionToken);
  res.json({ ok: true, message: 'Đã đăng xuất khỏi các thiết bị khác.' });
});

router.get('/me', (req, res) => {
  if (!req.user) return res.json({ user: null, character: null, unread_notifications: 0 });
  res.json(sessionPayload(req.user));
});

router.patch('/me', requireAuth, (req, res) => {
  const before = publicUser(req.user);
  const fields = {
    display_name: str(req.body.display_name ?? req.user.display_name, {
      max: 80,
      required: true,
      field: 'Tên hiển thị',
    }),
    bio: str(req.body.bio ?? req.user.bio, { max: 2000, field: 'Giới thiệu' }),
    fb_url: str(req.body.fb_url ?? req.user.fb_url, { max: 300, field: 'Facebook' }),
    social_url: str(req.body.social_url ?? req.user.social_url, { max: 300, field: 'Mạng xã hội' }),
    avatar_url: str(req.body.avatar_url ?? req.user.avatar_url, { max: 500 }),
    cover_url: str(req.body.cover_url ?? req.user.cover_url, { max: 500 }),
    privacy: ['public', 'members', 'private'].includes(req.body.privacy)
      ? req.body.privacy
      : req.user.privacy,
  };
  db.prepare(
    `UPDATE users SET display_name = ?, bio = ?, fb_url = ?, social_url = ?, avatar_url = ?, cover_url = ?, privacy = ?
     WHERE id = ?`
  ).run(
    fields.display_name,
    fields.bio,
    fields.fb_url,
    fields.social_url,
    fields.avatar_url,
    fields.cover_url,
    fields.privacy,
    req.user.id
  );
  audit(req.user.id, 'account.update', 'users', req.user.id, before, fields);
  const fresh = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json(sessionPayload(fresh));
});

router.post('/change-password', requireAuth, (req, res) => {
  if (!verifyPassword(req.body.current_password ?? '', req.user.password_hash)) {
    fail(400, 'Mật khẩu hiện tại không đúng.');
  }
  const next = validatePassword(req.body.new_password);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), req.user.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token <> ?').run(req.user.id, req.sessionToken);
  audit(req.user.id, 'account.change_password', 'users', req.user.id, null, { changed: true });
  res.json({ ok: true, message: 'Đã đổi mật khẩu và đăng xuất các thiết bị khác.' });
});

router.post('/change-email', requireAuth, (req, res) => {
  if (!verifyPassword(req.body.password ?? '', req.user.password_hash)) {
    fail(400, 'Mật khẩu không đúng.');
  }
  const email = str(req.body.email, { max: 190, required: true, field: 'Email' }).toLowerCase();
  if (!EMAIL_RE.test(email)) fail(400, 'Email không hợp lệ.');
  const taken = db.prepare('SELECT id FROM users WHERE email = ? AND id <> ?').get(email, req.user.id);
  if (taken) fail(409, 'Email này đã được sử dụng.');
  const before = { email: req.user.email };
  db.prepare('UPDATE users SET email = ? WHERE id = ?').run(email, req.user.id);
  audit(req.user.id, 'account.change_email', 'users', req.user.id, before, { email });
  res.json({ ok: true, message: 'Đã cập nhật email.' });
});

router.post('/forgot', (req, res) => {
  const email = str(req.body.email, { max: 190, required: true, field: 'Email' }).toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  let resetPath = null;
  if (user) {
    const token = randomBytes(24).toString('hex');
    const expires = new Date(Date.now() + 3600_000).toISOString();
    db.prepare('INSERT INTO password_resets (token, user_id, expires_at) VALUES (?, ?, ?)').run(
      token,
      user.id,
      expires
    );
    notifyAdmins(
      'Yêu cầu khôi phục mật khẩu',
      `${user.display_name} (${user.code}) vừa yêu cầu khôi phục mật khẩu.`,
      'support',
      '/admin?tab=support'
    );
    // No mail transport is configured in this environment, so the reset link is only
    // exposed to the requester while running the local preview.
    if (process.env.BASE44_PREVIEW_MODE === '1') resetPath = `/reset?token=${token}`;
  }
  res.json({
    ok: true,
    message: user
      ? 'Yêu cầu đã được ghi nhận. Ban quản trị cũng nhận được thông báo.'
      : 'Nếu email tồn tại, yêu cầu đã được ghi nhận.',
    reset_path: resetPath,
  });
});

router.post('/reset', (req, res) => {
  const token = str(req.body.token, { max: 200, required: true, field: 'Mã khôi phục' });
  const password = validatePassword(req.body.password);
  const row = db
    .prepare(`SELECT * FROM password_resets WHERE token = ? AND used = 0 AND expires_at > datetime('now')`)
    .get(token);
  if (!row) fail(400, 'Liên kết khôi phục không hợp lệ hoặc đã hết hạn.');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), row.user_id);
  db.prepare('UPDATE password_resets SET used = 1 WHERE token = ?').run(token);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);
  audit(row.user_id, 'account.reset_password', 'users', row.user_id, null, { changed: true });
  notify(row.user_id, 'Mật khẩu đã được đặt lại', 'Bạn đã đặt lại mật khẩu thành công.', 'account');
  res.json({ ok: true, message: 'Đã đặt lại mật khẩu. Hãy đăng nhập lại.' });
});

export default router;
