import multer from 'multer';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { UPLOAD_DIR } from './db.js';

const ALLOWED = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = ALLOWED.get(file.mimetype) ?? '.bin';
    cb(null, `${Date.now()}-${randomBytes(5).toString('hex')}${ext}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) {
      return cb(Object.assign(new Error('Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF.'), { status: 400 }));
    }
    cb(null, true);
  },
});

export const uploadRouter = (router) => {
  router.post('/upload', (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Bạn cần đăng nhập để tải ảnh.' });
    upload.single('file')(req, res, (err) => {
      if (err) {
        const message =
          err.code === 'LIMIT_FILE_SIZE' ? 'Ảnh vượt quá giới hạn 4MB.' : err.message;
        return res.status(err.status ?? 400).json({ error: message });
      }
      if (!req.file) return res.status(400).json({ error: 'Chưa chọn tệp.' });
      res.json({
        url: `/uploads/${path.basename(req.file.filename)}`,
        size: req.file.size,
        type: req.file.mimetype,
      });
    });
  });
  return router;
};
