/**
 * Declarative descriptions of every record type the admin console can manage.
 * The API uses them to validate writes and the console renders its forms from them.
 */

const ROLE_OPTIONS = [
  { value: 'player', label: 'Người chơi' },
  { value: 'admin', label: 'Quản trị viên' },
  { value: 'film_manager', label: 'Quản lý phim' },
  { value: 'mission_manager', label: 'Quản lý nhiệm vụ' },
  { value: 'account_manager', label: 'Quản lý tài khoản' },
  { value: 'data_manager', label: 'Quản lý dữ liệu' },
];

const text = (name, label, extra = {}) => ({ name, label, type: 'text', ...extra });
const area = (name, label, extra = {}) => ({ name, label, type: 'textarea', ...extra });
const num = (name, label, extra = {}) => ({ name, label, type: 'number', ...extra });
const select = (name, label, options, extra = {}) => ({ name, label, type: 'select', options, ...extra });
const image = (name, label) => ({ name, label, type: 'image' });
const date = (name, label) => ({ name, label, type: 'datetime' });
const url = (name, label) => ({ name, label, type: 'url' });
const links = (name, label) => ({ name, label, type: 'links' });

export const FILM_STATUS = [
  { value: 'preparing', label: 'Chuẩn bị' },
  { value: 'open', label: 'Đang mở đăng ký' },
  { value: 'closed', label: 'Đã đóng đăng ký' },
  { value: 'running', label: 'Đang diễn ra' },
  { value: 'finished', label: 'Đã kết thúc' },
  { value: 'archived', label: 'Đã lưu trữ' },
];

export const MISSION_STATUS = [
  { value: 'draft', label: 'Bản nháp' },
  { value: 'open', label: 'Đang mở' },
  { value: 'closed', label: 'Đã đóng' },
  { value: 'running', label: 'Đang diễn ra' },
  { value: 'finished', label: 'Đã kết thúc' },
  { value: 'archived', label: 'Đã lưu trữ' },
];

export const CHARACTER_STATUS = [
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'approved', label: 'Đã duyệt' },
  { value: 'changes', label: 'Yêu cầu chỉnh sửa' },
];

export const TEAM_STATUS = [
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'active', label: 'Đang hoạt động' },
  { value: 'disbanded', label: 'Đã giải thể' },
];

const DIFFICULTY = [
  { value: 'D', label: 'D — Người thường' },
  { value: 'C', label: 'C — Nguy hiểm' },
  { value: 'B', label: 'B — Khắc nghiệt' },
  { value: 'A', label: 'A — Tuyệt vọng' },
  { value: 'S', label: 'S — Cấm kỵ' },
  { value: 'X', label: 'X — Không kịch bản' },
];

export const COLLECTIONS = {
  users: {
    table: 'users',
    label: 'Tài khoản',
    singular: 'Tài khoản',
    roles: ['admin', 'account_manager'],
    search: ['code', 'email', 'display_name'],
    list: ['code', 'display_name', 'email', 'role', 'status', 'rt_balance', 'created_at'],
    fields: [
      text('email', 'Email', { required: true }),
      text('display_name', 'Tên hiển thị', { required: true }),
      select('role', 'Vai trò', ROLE_OPTIONS),
      select('status', 'Trạng thái', [
        { value: 'active', label: 'Hoạt động' },
        { value: 'locked', label: 'Đã khóa' },
      ]),
      image('avatar_url', 'Ảnh đại diện'),
      image('cover_url', 'Ảnh bìa'),
      area('bio', 'Giới thiệu'),
      url('fb_url', 'Facebook'),
      url('social_url', 'Mạng xã hội khác'),
      select('privacy', 'Quyền riêng tư', [
        { value: 'public', label: 'Công khai' },
        { value: 'members', label: 'Chỉ thành viên' },
        { value: 'private', label: 'Riêng tư' },
      ]),
      { name: 'password', label: 'Mật khẩu mới (bỏ trống nếu giữ nguyên)', type: 'password' },
    ],
  },

  characters: {
    table: 'characters',
    label: 'Hồ sơ OC',
    singular: 'Hồ sơ OC',
    roles: ['admin', 'account_manager'],
    search: ['code', 'name'],
    list: ['code', 'name', 'status', 'phy', 'intel', 'luck', 'created_at'],
    fields: [
      { name: 'user_id', label: 'Chủ sở hữu', type: 'user', required: true },
      text('name', 'Tên nhân vật', { required: true }),
      num('age', 'Tuổi', { min: 0, max: 9999 }),
      text('gender', 'Giới tính'),
      text('birthday', 'Ngày sinh'),
      area('bio', 'Tiểu sử'),
      image('avatar_url', 'Ảnh đại diện'),
      image('cover_url', 'Ảnh bìa'),
      url('fb_url', 'Facebook'),
      select('privacy', 'Quyền riêng tư', [
        { value: 'public', label: 'Công khai' },
        { value: 'members', label: 'Chỉ thành viên' },
        { value: 'private', label: 'Riêng tư' },
      ]),
      num('phy', 'Thể chất', { min: 0, max: 100 }),
      num('intel', 'Trí tuệ', { min: 0, max: 100 }),
      num('luck', 'May mắn', { min: 0, max: 100 }),
      select('status', 'Trạng thái duyệt', CHARACTER_STATUS),
      area('review_note', 'Ghi chú duyệt'),
      { name: 'team_id', label: 'Đoàn đội', type: 'team' },
    ],
  },

  teams: {
    table: 'teams',
    label: 'Đoàn đội',
    singular: 'Đoàn đội',
    roles: ['admin', 'account_manager'],
    search: ['code', 'name'],
    list: ['code', 'name', 'kind', 'status', 'created_at'],
    fields: [
      text('name', 'Tên đoàn đội', { required: true }),
      image('emblem_url', 'Biểu tượng'),
      image('cover_url', 'Ảnh bìa'),
      area('purpose', 'Mục đích hoạt động'),
      text('founded_at', 'Ngày thành lập'),
      select('status', 'Trạng thái', TEAM_STATUS),
      select('kind', 'Phân loại', [
        { value: 'standard', label: 'Đoàn đội thông thường' },
        { value: 'official', label: 'Tổ chức chính thức' },
      ]),
      { name: 'captain_character_id', label: 'Đội trưởng', type: 'character' },
      area('review_note', 'Ghi chú duyệt'),
    ],
  },

  films: {
    table: 'films',
    label: 'Phim',
    singular: 'Phim',
    roles: ['admin', 'film_manager'],
    search: ['code', 'title', 'genre'],
    list: ['code', 'title', 'difficulty', 'status', 'archived', 'created_at'],
    fields: [
      text('title', 'Tên phim', { required: true }),
      image('poster_url', 'Ảnh bìa'),
      text('genre', 'Thể loại'),
      select('difficulty', 'Độ khó', DIFFICULTY),
      num('min_players', 'Số người tối thiểu', { min: 1, max: 100 }),
      num('max_players', 'Số người tối đa', { min: 1, max: 100 }),
      num('duration_minutes', 'Thời lượng (phút)', { min: 0, max: 100000 }),
      select('status', 'Trạng thái', FILM_STATUS),
      date('registration_opens_at', 'Mở đăng ký'),
      date('registration_closes_at', 'Đóng đăng ký'),
      date('starts_at', 'Bắt đầu'),
      date('ends_at', 'Kết thúc'),
      area('synopsis', 'Giới thiệu công khai'),
      area('conditions', 'Điều kiện tham gia'),
      num('reward_bad', 'Thưởng Bad Ending (RT)', { min: 0, max: 1000000 }),
      num('reward_normal', 'Thưởng Normal Ending (RT)', { min: 0, max: 1000000 }),
      num('reward_good', 'Thưởng Good Ending (RT)', { min: 0, max: 1000000 }),
      num('reward_hidden', 'Thưởng Hidden Ending (RT)', { min: 0, max: 1000000 }),
      area('hidden_rules', 'Quy tắc ẩn (chỉ quản trị)'),
      links('links', 'Liên kết bài viết'),
      { name: 'archived', label: 'Lưu trữ', type: 'checkbox' },
    ],
  },

  missions: {
    table: 'missions',
    label: 'Nhiệm vụ & sự kiện',
    singular: 'Nhiệm vụ / sự kiện',
    roles: ['admin', 'mission_manager'],
    search: ['code', 'title'],
    list: ['code', 'title', 'kind', 'status', 'reward_rt', 'archived'],
    fields: [
      select('kind', 'Loại', [
        { value: 'mission', label: 'Nhiệm vụ' },
        { value: 'event', label: 'Sự kiện' },
      ]),
      text('title', 'Tên', { required: true }),
      image('image_url', 'Ảnh minh họa'),
      area('summary', 'Tóm tắt'),
      area('content', 'Nội dung đầy đủ'),
      area('conditions', 'Điều kiện tham gia'),
      area('requirements', 'Yêu cầu hoàn thành'),
      date('starts_at', 'Bắt đầu'),
      date('ends_at', 'Kết thúc'),
      num('reward_rt', 'Thưởng RT', { min: 0, max: 1000000 }),
      select('mode', 'Hình thức', [
        { value: 'solo', label: 'Cá nhân' },
        { value: 'group', label: 'Nhóm' },
      ]),
      num('max_participants', 'Số người tối đa', { min: 0, max: 1000 }),
      select('status', 'Trạng thái', MISSION_STATUS),
      links('links', 'Liên kết bài viết'),
      { name: 'archived', label: 'Lưu trữ', type: 'checkbox' },
    ],
  },

  monsters: {
    table: 'monsters',
    label: 'Quái vật & thực thể',
    singular: 'Hồ sơ thực thể',
    roles: ['admin', 'data_manager'],
    search: ['code', 'name'],
    list: ['code', 'name', 'total', 'tier'],
    fields: [
      text('name', 'Tên', { required: true }),
      image('image_url', 'Hình ảnh'),
      area('description', 'Mô tả'),
      area('origin', 'Nguồn gốc / thông tin đã biết'),
      area('abilities', 'Khả năng và đặc tính'),
      area('appearance', 'Điều kiện xuất hiện'),
      area('rules', 'Quy tắc hoạt động'),
      num('s_atk', 'Sức tấn công', { min: 0, max: 5 }),
      num('s_def', 'Độ bền', { min: 0, max: 5 }),
      num('s_spd', 'Tốc độ', { min: 0, max: 5 }),
      num('s_int', 'Trí tuệ', { min: 0, max: 5 }),
      num('s_pow', 'Dị năng', { min: 0, max: 5 }),
      num('s_rng', 'Phạm vi ảnh hưởng', { min: 0, max: 5 }),
    ],
  },

  items: {
    table: 'items',
    label: 'Vật phẩm',
    singular: 'Vật phẩm',
    roles: ['admin', 'data_manager'],
    search: ['code', 'name'],
    list: ['code', 'name', 'total'],
    fields: [
      text('name', 'Tên', { required: true }),
      image('image_url', 'Hình ảnh'),
      area('description', 'Mô tả'),
      area('usage', 'Công dụng'),
      area('conditions', 'Điều kiện sử dụng'),
      area('limits', 'Giới hạn'),
      text('duration', 'Thời gian duy trì'),
      text('uses', 'Số lần sử dụng'),
      area('side_effects', 'Tác dụng phụ'),
      num('s_effect', 'Hiệu quả tác động', { min: 0, max: 5 }),
      num('s_range', 'Phạm vi', { min: 0, max: 5 }),
      num('s_duration', 'Thời gian duy trì (điểm)', { min: 0, max: 5 }),
      num('s_uses', 'Số lần sử dụng (điểm)', { min: 0, max: 5 }),
      num('s_flex', 'Tính linh hoạt', { min: 0, max: 5 }),
    ],
  },

  abilities: {
    table: 'abilities',
    label: 'Dị năng',
    singular: 'Dị năng',
    roles: ['admin', 'data_manager'],
    search: ['code', 'name'],
    list: ['code', 'name', 'total'],
    fields: [
      text('name', 'Tên', { required: true }),
      image('image_url', 'Hình ảnh minh họa'),
      area('description', 'Mô tả'),
      area('effect', 'Hiệu ứng'),
      area('activation', 'Điều kiện kích hoạt'),
      text('scope', 'Phạm vi'),
      text('duration', 'Thời gian duy trì'),
      text('cost', 'Tiêu hao'),
      text('cooldown', 'Thời gian hồi chiêu'),
      area('side_effects', 'Tác dụng phụ'),
      area('limits', 'Giới hạn sử dụng'),
      num('s_power', 'Sức mạnh hiệu ứng', { min: 0, max: 5 }),
      num('s_range', 'Phạm vi (điểm)', { min: 0, max: 5 }),
      num('s_duration', 'Thời gian duy trì (điểm)', { min: 0, max: 5 }),
      num('s_control', 'Khả năng kiểm soát', { min: 0, max: 5 }),
      num('s_flex', 'Tính linh hoạt', { min: 0, max: 5 }),
    ],
  },

  announcements: {
    table: 'announcements',
    label: 'Thông báo chung',
    singular: 'Thông báo',
    roles: ['admin'],
    search: ['title'],
    list: ['id', 'title', 'level', 'pinned', 'created_at'],
    fields: [
      text('title', 'Tiêu đề', { required: true }),
      area('body', 'Nội dung'),
      select('level', 'Mức độ', [
        { value: 'info', label: 'Thông tin' },
        { value: 'warning', label: 'Cảnh báo' },
        { value: 'critical', label: 'Khẩn cấp' },
      ]),
      { name: 'pinned', label: 'Ghim lên đầu', type: 'checkbox' },
      { name: 'broadcast', label: 'Gửi thông báo đến toàn bộ thành viên', type: 'checkbox' },
    ],
  },

  achievements: {
    table: 'achievements',
    label: 'Thành tích',
    singular: 'Thành tích',
    roles: ['admin', 'data_manager'],
    search: ['code', 'name'],
    list: ['code', 'name'],
    fields: [
      text('name', 'Tên thành tích', { required: true }),
      area('description', 'Mô tả'),
      text('icon', 'Biểu tượng (emoji)'),
    ],
  },
};

export const CODE_PREFIX = {
  users: ['GHA', 4],
  characters: ['OC', 4],
  teams: ['TEAM', 3],
  films: ['FILM', 3],
  missions: ['MS', 3],
  monsters: ['ENT', 3],
  items: ['ITM', 3],
  abilities: ['ABL', 3],
  achievements: ['ACH', 3],
};

export const SCORE_FIELDS = {
  monsters: ['s_atk', 's_def', 's_spd', 's_int', 's_pow', 's_rng'],
  items: ['s_effect', 's_range', 's_duration', 's_uses', 's_flex'],
  abilities: ['s_power', 's_range', 's_duration', 's_control', 's_flex'],
};

export function optionsFor(field, db) {
  if (field.type === 'user') {
    return db.prepare('SELECT id, code, display_name AS name FROM users ORDER BY id').all();
  }
  if (field.type === 'team') {
    return db.prepare('SELECT id, code, name FROM teams ORDER BY id').all();
  }
  if (field.type === 'character') {
    return db.prepare('SELECT id, code, name FROM characters ORDER BY id').all();
  }
  return [];
}
