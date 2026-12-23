import express from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { db, UPLOAD_DIR } from './db.js';
import { loadUser, purgeExpiredSessions } from './auth.js';
import authRoutes from './routes/auth.js';
import contentRoutes from './routes/content.js';
import playerRoutes from './routes/player.js';
import adminRoutes from './routes/admin.js';
import { uploadRouter } from './upload.js';
import { seedIfEmpty } from './seed.js';

const PORT = Number(process.env.API_PORT || 8000);
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(loadUser);

app.get('/api/health', (_req, res) => {
  const users = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  res.json({ status: 'ok', users, time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api', playerRoutes);
app.use('/api', contentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', uploadRouter(express.Router()));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', index: false, fallthrough: true }));

// Production build (npm run build) is served by the API when it exists.
const dist = path.resolve('dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false }));
  app.get(/^\/(?!api|uploads).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use('/api', (_req, res) => res.status(404).json({ error: 'Không tìm thấy API.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status ?? (err instanceof SyntaxError ? 400 : 500);
  if (status >= 500) console.error('[api]', err);
  res.status(status).json({ error: status >= 500 ? 'Máy chủ gặp sự cố. Vui lòng thử lại.' : err.message });
});

seedIfEmpty();
purgeExpiredSessions();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[api] GHA // RETAKE listening on :${PORT}`);
});
