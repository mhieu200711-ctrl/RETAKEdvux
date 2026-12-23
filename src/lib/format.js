export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  let text = String(value);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(text)) text = `${text.replace(' ', 'T')}Z`;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

const pad = (n) => String(n).padStart(2, '0');

export function fmtDate(value) {
  const date = parseDate(value);
  if (!date) return '—';
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function fmtDateTime(value) {
  const date = parseDate(value);
  if (!date) return '—';
  return `${fmtDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fmtDayMonth(value) {
  const date = parseDate(value);
  if (!date) return '—';
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

export function fmtRelative(value) {
  const date = parseDate(value);
  if (!date) return '—';
  const diff = date.getTime() - Date.now();
  const abs = Math.abs(diff);
  const units = [
    [864e5 * 30, 'tháng'],
    [864e5 * 7, 'tuần'],
    [864e5, 'ngày'],
    [36e5, 'giờ'],
    [6e4, 'phút'],
  ];
  if (abs < 6e4) return 'vừa xong';
  for (const [ms, label] of units) {
    if (abs >= ms) {
      const amount = Math.floor(abs / ms);
      return diff < 0 ? `${amount} ${label} trước` : `trong ${amount} ${label}`;
    }
  }
  return 'vừa xong';
}

export const fmtNum = (value) => new Intl.NumberFormat('vi-VN').format(Number(value) || 0);

export const toInputDateTime = (value) => {
  const date = parseDate(value);
  if (!date) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase() || 'GH';

export const FILM_STATUS = {
  preparing: { label: 'Chuẩn bị', tone: 'muted' },
  open: { label: 'Đang mở đăng ký', tone: 'ok' },
  closed: { label: 'Đã đóng đăng ký', tone: 'warn' },
  running: { label: 'Đang diễn ra', tone: 'info' },
  finished: { label: 'Đã kết thúc', tone: 'violet' },
  archived: { label: 'Đã lưu trữ', tone: 'muted' },
};

export const MISSION_STATUS = {
  draft: { label: 'Bản nháp', tone: 'muted' },
  open: { label: 'Đang mở', tone: 'ok' },
  closed: { label: 'Đã đóng', tone: 'warn' },
  running: { label: 'Đang diễn ra', tone: 'info' },
  finished: { label: 'Đã kết thúc', tone: 'violet' },
  archived: { label: 'Đã lưu trữ', tone: 'muted' },
};

export const CHARACTER_STATUS = {
  pending: { label: 'Chờ duyệt', tone: 'warn' },
  approved: { label: 'Đã duyệt', tone: 'ok' },
  changes: { label: 'Yêu cầu chỉnh sửa', tone: 'danger' },
};

export const REGISTRATION_STATUS = {
  pending: { label: 'Chờ duyệt', tone: 'warn' },
  approved: { label: 'Đã duyệt', tone: 'ok' },
  rejected: { label: 'Từ chối', tone: 'danger' },
  cancelled: { label: 'Đã hủy', tone: 'muted' },
  completed: { label: 'Hoàn thành', tone: 'violet' },
};

export const TEAM_STATUS = {
  pending: { label: 'Chờ duyệt', tone: 'warn' },
  active: { label: 'Đang hoạt động', tone: 'ok' },
  disbanded: { label: 'Đã giải thể', tone: 'muted' },
};

export const TICKET_STATUS = {
  new: { label: 'Mới', tone: 'info' },
  processing: { label: 'Đang xử lý', tone: 'warn' },
  answered: { label: 'Đã phản hồi', tone: 'ok' },
  closed: { label: 'Đã đóng', tone: 'muted' },
};

export const ENDING = {
  bad: { label: 'Bad Ending', tone: 'danger' },
  normal: { label: 'Normal Ending', tone: 'muted' },
  good: { label: 'Good Ending', tone: 'ok' },
  hidden: { label: 'Hidden Ending', tone: 'violet' },
};

export const DIFFICULTY = {
  D: 'Người thường',
  C: 'Nguy hiểm',
  B: 'Khắc nghiệt',
  A: 'Tuyệt vọng',
  S: 'Cấm kỵ',
  X: 'Không kịch bản',
};

export const ROLE_LABEL = {
  player: 'Người chơi',
  admin: 'Quản trị viên',
  film_manager: 'Quản lý phim',
  mission_manager: 'Quản lý nhiệm vụ',
  account_manager: 'Quản lý tài khoản',
  data_manager: 'Quản lý dữ liệu',
};

export const TICKET_CATEGORY = {
  complaint: 'Khiếu nại',
  bug: 'Báo lỗi website',
  rt: 'Kiểm tra RT',
  account: 'Hỗ trợ tài khoản',
  other: 'Yêu cầu khác',
};

export const gradeTone = (grade) => {
  if (grade === 'Hoàn hảo') return 'violet';
  if (grade === 'Rất cao' || grade === 'Cao') return 'ok';
  if (grade === 'Trung bình') return 'info';
  if (grade === 'Thấp') return 'warn';
  return 'danger';
};

export const tierTone = (tier) => {
  if (tier === 'Đặc biệt nguy hiểm') return 'danger';
  if (tier === 'Rất cao' || tier === 'Cao') return 'warn';
  if (tier === 'Trung bình') return 'info';
  return 'muted';
};

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const cx = (...values) => values.filter(Boolean).join(' ');
