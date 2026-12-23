import { pathToFileURL } from 'node:url';
import { db, allocCode, setSetting } from './db.js';
import { hashPassword } from './auth.js';
import { audit, notify, monsterTier, computeFilmScore } from './lib.js';

const U = (id, w = 900) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;

const IMG = {
  hero: U('1519608487953-e999c86e7455', 1600),
  film1: U('1478720568477-152d9b164e26'),
  film2: U('1489599849927-2ee91cede3ba'),
  film3: U('1518709268805-4e9042af2176'),
  film4: U('1503387762-592deb58ef4e'),
  film5: U('1526374965328-7f61d4dc18c5'),
  film6: U('1493711662062-fa541adb3fc8'),
  mission1: U('1497366216548-37526070297c'),
  mission2: U('1487958449943-2429e8be8625'),
  mission3: U('1519501025264-65ba15a82390'),
  mission4: U('1516549655169-df83a0774514'),
  monster1: U('1532187863486-abf9dbad1b69'),
  monster2: U('1550751827-4bd374c3f58b'),
  item1: U('1526374965328-7f61d4dc18c5', 700),
  item2: U('1503387762-592deb58ef4e', 700),
  ability1: U('1518709268805-4e9042af2176', 700),
  ability2: U('1470813740244-df37b8c1edcb', 700),
  avatar1: U('1500648767791-00dcc994a43e', 400),
  avatar2: U('1534528741775-53994a69daeb', 400),
  avatar3: U('1517841905240-472988babdf9', 400),
  avatar4: U('1531427186611-ecfd6d936c79', 400),
  team1: U('1487958449943-2429e8be8625'),
  team2: U('1497366216548-37526070297c'),
};

const iso = (offsetDays, hour = 20, minute = 0) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  date.setUTCHours(hour, minute, 0, 0);
  return date.toISOString().slice(0, 16);
};

const TABLES = [
  'sessions',
  'password_resets',
  'support_replies',
  'support_tickets',
  'notifications',
  'rt_transactions',
  'character_achievements',
  'character_items',
  'character_abilities',
  'film_results',
  'film_registrations',
  'mission_registrations',
  'ng_runs',
  'team_members',
  'characters',
  'teams',
  'films',
  'missions',
  'monsters',
  'items',
  'abilities',
  'achievements',
  'announcements',
  'audit_log',
  'users',
  'codes',
  'settings',
];

export function seed(force = false) {
  if (force) {
    db.pragma('foreign_keys = OFF');
    for (const table of TABLES) db.prepare(`DELETE FROM ${table}`).run();
    db.pragma('foreign_keys = ON');
  }

  const defaults = {
    site_tagline: 'Viết lại đoạn kết trước khi danh đề hiện lên.',
    hero_image: IMG.hero,
    music_url: '',
    music_label: 'RETAKE — Ambient Score',
    ops_status: 'ONLINE',
    contact_email: 'gha.retake@proton.me',
    facebook_url: 'https://www.facebook.com/groups/gha.retake',
    discord_url: '',
    version: 'v1.0.0',
  };
  for (const [key, value] of Object.entries(defaults)) setSetting(key, value);

  /* ------------------------------------------------------------- users --- */
  const insertUser = db.prepare(
    `INSERT INTO users (code, email, password_hash, display_name, role, avatar_url, bio, fb_url, privacy, is_sample)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const makeUser = (email, password, name, role, avatar, bio, privacy = 'members') => {
    const code = allocCode('GHA', 4);
    const info = insertUser.run(code, email, hashPassword(password), name, role, avatar, bio, null, privacy);
    return db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  };

  const admin = makeUser('admin@gha.retake', 'GhaAdmin!2025', 'Chỉ huy GHA', 'admin', null, 'Quản trị viên cấp cao của GHA.');
  makeUser('phim@gha.retake', 'GhaFilm!2025', 'Giám đốc phim', 'film_manager', null, 'Phụ trách vận hành phim.');
  makeUser('nhiemvu@gha.retake', 'GhaMission!2025', 'Điều phối nhiệm vụ', 'mission_manager', null, 'Phụ trách nhiệm vụ và sự kiện.');
  makeUser('dulieu@gha.retake', 'GhaData!2025', 'Quản lý kho dữ liệu', 'data_manager', null, 'Phụ trách kho dữ liệu RETAKE.');
  const player1 = makeUser('player@gha.retake', 'GhaPlayer!2025', 'Minh Khuê', 'player', IMG.avatar1, 'Diễn viên tự do, hoạt động tại Hắc Vực.', 'public');
  const player2 = makeUser('baolong@gha.retake', 'GhaPlayer!2025', 'Bảo Long', 'player', IMG.avatar2, 'Thành viên Tàn Dư.', 'members');
  const player3 = makeUser('hamy@gha.retake', 'GhaPlayer!2025', 'Hà My', 'player', IMG.avatar3, 'Chuyên gia manh mối.', 'public');
  const player4 = makeUser('vuanh@gha.retake', 'GhaPlayer!2025', 'Vũ Anh', 'player', IMG.avatar4, 'Thành viên mới.', 'members');

  /* ------------------------------------------------------------- teams --- */
  const insertTeam = db.prepare(
    `INSERT INTO teams (code, name, emblem_url, cover_url, purpose, founded_at, status, kind, captain_character_id, is_sample)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const team1Code = allocCode('TEAM', 3);
  const team1Id = insertTeam.run(
    team1Code,
    'Hắc Vực',
    IMG.team1,
    IMG.team1,
    'Tổ chức chính thức được RETAKE công nhận, chuyên điều tra các điểm méo kịch bản cấp cao.',
    '2024-02-11',
    'active',
    'official',
    null
  ).lastInsertRowid;
  const team2Code = allocCode('TEAM', 3);
  const team2Id = insertTeam.run(
    team2Code,
    'Tàn Dư',
    IMG.team2,
    IMG.team2,
    'Đoàn đội thông thường, hoạt động độc lập, chuyên săn manh mối trong các phim cấp C–B.',
    '2025-06-03',
    'active',
    'standard',
    null
  ).lastInsertRowid;
  const team3Code = allocCode('TEAM', 3);
  const team3Id = insertTeam.run(
    team3Code,
    'Người Quan Sát',
    null,
    null,
    'Nhóm tình báo mới, đang chờ RETAKE phê duyệt.',
    '2026-11-20',
    'pending',
    'standard',
    null
  ).lastInsertRowid;

  /* -------------------------------------------------------- characters --- */
  const insertCharacter = db.prepare(
    `INSERT INTO characters (code, user_id, name, age, gender, birthday, bio, avatar_url, cover_url, fb_url, privacy, phy, intel, luck, status, team_id, approved_at, is_sample)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), 1)`
  );
  const character = (user, name, age, gender, birthday, bio, avatar, phy, intel, luck, status, teamId, fb) => {
    const code = allocCode('OC', 4);
    const info = insertCharacter.run(
      code,
      user.id,
      name,
      age,
      gender,
      birthday,
      bio,
      avatar,
      IMG.film3,
      fb,
      'public',
      phy,
      intel,
      luck,
      status,
      teamId
    );
    return db.prepare('SELECT * FROM characters WHERE id = ?').get(info.lastInsertRowid);
  };

  const oc1 = character(
    player1,
    'Lâm Tử Hàn',
    24,
    'Nam',
    '2002-03-14',
    'Cựu kỹ thuật viên phòng chiếu của RETAKE Cinema. Tử Hàn tỉnh dậy giữa một buổi casting không có người tuyển, và nhận ra mọi bộ phim anh từng xem đều đang ghi lại chính mình.\n\nAnh có thói quen ghi chép mọi chi tiết bất thường — thói quen đã cứu anh ít nhất bốn lần.',
    IMG.avatar1,
    42,
    35,
    23,
    'approved',
    team1Id,
    'https://facebook.com/gha.retake'
  );
  const oc2 = character(
    player2,
    'Trần Dạ Vũ',
    29,
    'Nam',
    '1997-09-02',
    'Tay săn dị vật, từng sống sót qua ba lượt NG liên tiếp. Dạ Vũ không tin vào kịch bản, chỉ tin vào những gì mình đã chứng kiến.',
    IMG.avatar2,
    28,
    46,
    26,
    'approved',
    team2Id,
    null
  );
  const oc3 = character(
    player3,
    'Hứa Ninh',
    21,
    'Nữ',
    '2005-12-27',
    'Chuyên gia giải mã manh mối, có khả năng đọc được cấu trúc kịch bản ẩn trong vài phút. Cô ghét tiếng chuông báo hết hồi.',
    IMG.avatar3,
    33,
    33,
    34,
    'approved',
    team1Id,
    null
  );
  const oc4 = character(
    player4,
    'Kỳ Phong',
    26,
    'Nam',
    '2000-07-08',
    'Diễn viên mới, chưa từng bước vào RETAKE Cinema. Hồ sơ đang chờ ban quản trị duyệt.',
    IMG.avatar4,
    51,
    24,
    25,
    'pending',
    team3Id,
    null
  );

  db.prepare('UPDATE teams SET captain_character_id = ? WHERE id = ?').run(oc1.id, team1Id);
  db.prepare('UPDATE teams SET captain_character_id = ? WHERE id = ?').run(oc2.id, team2Id);
  db.prepare('UPDATE teams SET captain_character_id = ? WHERE id = ?').run(oc4.id, team3Id);

  const addMember = db.prepare('INSERT INTO team_members (team_id, character_id, role) VALUES (?, ?, ?)');
  addMember.run(team1Id, oc1.id, 'captain');
  addMember.run(team1Id, oc3.id, 'member');
  addMember.run(team2Id, oc2.id, 'captain');
  addMember.run(team3Id, oc4.id, 'captain');

  /* -------------------------------------------------------------- films --- */
  const insertFilm = db.prepare(
    `INSERT INTO films (code, title, poster_url, genre, difficulty, min_players, max_players, duration_minutes, status,
       registration_opens_at, registration_closes_at, starts_at, ends_at, synopsis, conditions,
       reward_bad, reward_normal, reward_good, reward_hidden, hidden_rules, links, archived, is_sample)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const film = (data) => {
    const code = allocCode('FILM', 3);
    const info = insertFilm.run(
      code,
      data.title,
      data.poster,
      data.genre,
      data.difficulty,
      data.min ?? 2,
      data.max ?? 6,
      data.duration ?? 240,
      data.status,
      data.opens ?? null,
      data.closes ?? null,
      data.starts ?? null,
      data.ends ?? null,
      data.synopsis,
      data.conditions,
      data.reward_bad ?? null,
      data.reward_normal ?? null,
      data.reward_good ?? null,
      data.reward_hidden ?? null,
      data.hidden_rules ?? null,
      JSON.stringify(data.links ?? []),
      data.archived ?? 0
    );
    return db.prepare('SELECT * FROM films WHERE id = ?').get(info.lastInsertRowid);
  };

  const film1 = film({
    title: 'Đêm Không Có Bình Minh',
    poster: IMG.film1,
    genre: 'Kinh dị sinh tồn',
    difficulty: 'B',
    min: 3,
    max: 6,
    duration: 300,
    status: 'open',
    opens: iso(-3, 8),
    closes: iso(6, 23),
    starts: iso(7, 20),
    ends: iso(10, 2),
    synopsis:
      'Một rạp chiếu phim đóng cửa từ năm 1998 bất ngờ phát sáng trở lại. Sáu người được ghi tên vào danh sách khán giả đặc biệt. Suất chiếu bắt đầu lúc 23:59 và theo lịch, nó sẽ không bao giờ kết thúc.\n\nĐiều duy nhất hệ thống tiết lộ: "Hãy tìm ra ai là người đã bấm nút khởi chạy lại."',
    conditions: 'Hồ sơ OC đã được duyệt. Ưu tiên thành viên có Trí tuệ từ 30 trở lên. Không nhận người đang trong lượt NG.',
    reward_bad: 60,
    reward_normal: 140,
    reward_good: 280,
    reward_hidden: 650,
    hidden_rules: 'Bí mật: người thứ bảy trong danh sách không tồn tại cho đến hồi 3. Không tiết lộ cho diễn viên.',
    links: [
      { label: 'Bài giới thiệu phim', url: 'https://www.facebook.com/groups/gha.retake/posts/1' },
      { label: 'Bài mở đầu Roleplay', url: 'https://www.facebook.com/groups/gha.retake/posts/2' },
    ],
  });

  const film2 = film({
    title: 'Tiếng Gọi Từ Tầng 13',
    poster: IMG.film2,
    genre: 'Tâm lý — Siêu nhiên',
    difficulty: 'A',
    min: 2,
    max: 4,
    duration: 240,
    status: 'running',
    opens: iso(-9, 8),
    closes: iso(-2, 23),
    starts: iso(-1, 21),
    ends: iso(2, 23),
    synopsis:
      'Tòa nhà Hera chỉ có 12 tầng. Nhưng thang máy vẫn dừng ở tầng 13 mỗi khi trời mưa.\n\nBốn diễn viên được phân công kiểm tra. Hệ thống không cung cấp thêm thông tin nào ngoài một câu: "Đừng trả lời khi có người gọi tên bạn."',
    conditions: 'Bắt buộc có ít nhất một người sở hữu dị năng. Không nhận hồ sơ đang chờ duyệt.',
    reward_bad: 80,
    reward_normal: 180,
    reward_good: 360,
    reward_hidden: 800,
    links: [{ label: 'Bài Roleplay chính', url: 'https://www.facebook.com/groups/gha.retake/posts/3' }],
  });

  const film3 = film({
    title: 'Người Thứ Bảy',
    poster: IMG.film3,
    genre: 'Trinh thám — Dị biến',
    difficulty: 'B',
    min: 3,
    max: 5,
    duration: 280,
    status: 'finished',
    opens: iso(-30, 8),
    closes: iso(-22, 23),
    starts: iso(-21, 20),
    ends: iso(-10, 2),
    synopsis:
      'Một căn hộ chung cư bị niêm phong sau vụ mất tích của sáu người. Đêm thứ bảy, có bảy người bước vào.\n\nHệ thống đã đóng phim này. Kết quả và điểm hoàn thành được lưu trong hồ sơ phim.',
    conditions: 'Đã hoàn thành ít nhất một phim cấp C trở lên.',
    reward_bad: 50,
    reward_normal: 120,
    reward_good: 240,
    reward_hidden: 600,
    links: [{ label: 'Bài tổng kết phim', url: 'https://www.facebook.com/groups/gha.retake/posts/4' }],
  });

  const film4 = film({
    title: 'Nhà Hát Bỏ Hoang',
    poster: IMG.film4,
    genre: 'Sân khấu — Kinh dị',
    difficulty: 'C',
    min: 4,
    max: 8,
    duration: 200,
    status: 'preparing',
    opens: iso(5, 8),
    closes: iso(12, 23),
    starts: iso(14, 20),
    synopsis:
      'Một nhà hát bị bỏ hoang ba mươi năm vẫn có người soát vé mỗi tối. Chương trình chưa được công bố.\n\nMức thưởng cho phim này sẽ được ban điều hành thiết lập trước khi mở đăng ký.',
    conditions: 'Đang cập nhật theo quy chế GHA.',
  });

  const film5 = film({
    title: 'Hầm Ngầm 07',
    poster: IMG.film5,
    genre: 'Sinh tồn — Cận khoa học',
    difficulty: 'A',
    min: 2,
    max: 4,
    duration: 260,
    status: 'open',
    opens: iso(-1, 8),
    closes: iso(2, 23),
    starts: iso(3, 21),
    ends: iso(6, 3),
    synopsis:
      'Hệ thống thông gió của khu căn cứ 07 ngừng hoạt động. Bốn diễn viên được đưa xuống để khởi động lại máy phát.\n\nHồ sơ cho thấy hầm ngầm này không có trong bản thiết kế gốc.',
    conditions: 'Ưu tiên Thể chất từ 35. Không nhận người đang trong lượt NG.',
    reward_bad: 100,
    reward_normal: 220,
    reward_good: 450,
    reward_hidden: 1000,
    links: [{ label: 'Bài thông báo', url: 'https://www.facebook.com/groups/gha.retake/posts/5' }],
  });

  const film6 = film({
    title: 'Vũ Điệu Của Kẻ Chết',
    poster: IMG.film6,
    genre: 'Nghệ thuật — Siêu nhiên',
    difficulty: 'S',
    min: 3,
    max: 6,
    duration: 320,
    status: 'archived',
    opens: iso(-70, 8),
    closes: iso(-60, 23),
    starts: iso(-58, 20),
    ends: iso(-50, 2),
    synopsis: 'Phim đã kết thúc và được lưu trữ. Dữ liệu vẫn tra cứu được theo quy chế.',
    conditions: 'Đã đóng.',
    reward_bad: 120,
    reward_normal: 260,
    reward_good: 520,
    reward_hidden: 1200,
    archived: 1,
  });

  /* ----------------------------------------------------------- missions --- */
  const insertMission = db.prepare(
    `INSERT INTO missions (code, kind, title, image_url, summary, content, conditions, requirements, starts_at, ends_at,
       reward_rt, mode, max_participants, status, links, archived, is_sample)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const mission = (data) => {
    const code = allocCode('MS', 3);
    const info = insertMission.run(
      code,
      data.kind,
      data.title,
      data.image,
      data.summary,
      data.content,
      data.conditions,
      data.requirements,
      data.starts ?? null,
      data.ends ?? null,
      data.reward ?? 0,
      data.mode ?? 'solo',
      data.max ?? null,
      data.status,
      JSON.stringify(data.links ?? []),
      data.archived ?? 0
    );
    return db.prepare('SELECT * FROM missions WHERE id = ?').get(info.lastInsertRowid);
  };

  const mission1 = mission({
    kind: 'mission',
    title: 'Thu Thập Mảnh Gương',
    image: IMG.mission1,
    summary: 'Ba mảnh gương vỡ từ phòng chiếu số 4 đã biến mất khỏi kho lưu trữ.',
    content:
      'Kho lưu trữ RETAKE ghi nhận ba mảnh gương vỡ biến mất trong cùng một đêm. Mỗi mảnh phản chiếu một phiên bản khác của người nhìn vào nó.\n\nNhiệm vụ: tìm lại ba mảnh gương, ghi chép chính xác những gì xuất hiện trong gương và báo cáo lại cho ban điều hành. Không được nhìn quá 10 giây mỗi lần.',
    conditions: 'Hồ sơ đã duyệt. Khuyến nghị có Trí tuệ từ 30.',
    requirements: 'Báo cáo đủ ba mảnh gương kèm mô tả hình ảnh phản chiếu.',
    starts: iso(-2, 8),
    ends: iso(4, 23),
    reward: 120,
    mode: 'solo',
    status: 'open',
    links: [{ label: 'Bài đăng gốc', url: 'https://www.facebook.com/groups/gha.retake/posts/6' }],
  });

  const mission2 = mission({
    kind: 'mission',
    title: 'Tuần Tra Hành Lang Tầng 13',
    image: IMG.mission2,
    summary: 'Hành lang tầng 13 xuất hiện trở lại. Cần người tuần tra theo ca.',
    content:
      'Hành lang tầng 13 đã xuất hiện trở lại sau bảy tháng. Nhóm tuần tra gồm tối đa sáu người, chia ba ca.\n\nQuy tắc: không đi một mình, không mang theo gương, không đáp lại bất kỳ âm thanh nào phát ra từ phía sau.',
    conditions: 'Hồ sơ đã duyệt, ưu tiên thành viên đoàn đội chính thức.',
    requirements: 'Ghi nhật ký từng ca và báo cáo bất thường trong vòng 12 giờ.',
    starts: iso(-1, 20),
    ends: iso(5, 6),
    reward: 200,
    mode: 'group',
    max: 6,
    status: 'running',
  });

  const mission3 = mission({
    kind: 'event',
    title: 'Đêm Hội Mặt Nạ Đen',
    image: IMG.mission3,
    summary: 'Sự kiện thường niên của GHA: trao đổi manh mối, không ai được lộ danh tính.',
    content:
      'Đêm hội Mặt Nạ Đen là dịp duy nhất trong năm các diễn viên được trao đổi manh mối mà không cần khai báo danh tính.\n\nMỗi người mang theo một manh mối thật và một manh mối giả. Ban điều hành sẽ chấm điểm dựa trên số manh mối thật được xác thực.',
    conditions: 'Mọi hồ sơ đã duyệt đều có thể tham gia.',
    requirements: 'Tham dự đủ thời lượng sự kiện và nộp bảng manh mối.',
    starts: iso(3, 19),
    ends: iso(3, 23),
    reward: 80,
    mode: 'group',
    max: 20,
    status: 'open',
    links: [{ label: 'Hướng dẫn sự kiện', url: 'https://www.facebook.com/groups/gha.retake/posts/7' }],
  });

  const mission4 = mission({
    kind: 'mission',
    title: 'Điều Tra Tiếng Khóc Trong Hầm',
    image: IMG.mission4,
    summary: 'Tiếng khóc phát ra từ hầm để xe đã ngừng. Kết quả điều tra đã được ghi nhận.',
    content: 'Nhiệm vụ đã kết thúc. Báo cáo và phần thưởng đã được trao.',
    conditions: 'Đã đóng.',
    requirements: 'Báo cáo điều tra.',
    starts: iso(-20, 8),
    ends: iso(-12, 23),
    reward: 150,
    mode: 'solo',
    status: 'finished',
  });

  const mission5 = mission({
    kind: 'event',
    title: 'Triển Lãm Di Vật Dị Thường',
    image: IMG.mission3,
    summary: 'Bản nháp sự kiện — chưa mở đăng ký.',
    content: 'Ban điều hành đang chuẩn bị danh mục di vật cho triển lãm.',
    conditions: 'Đang cập nhật.',
    requirements: 'Đang cập nhật.',
    starts: iso(18, 9),
    ends: iso(20, 21),
    reward: 60,
    mode: 'group',
    max: 30,
    status: 'draft',
  });

  const mission6 = mission({
    kind: 'mission',
    title: 'Truy Lùng Kẻ Mạo Danh',
    image: IMG.mission1,
    summary: 'Đã kết thúc và lưu trữ.',
    content: 'Hồ sơ lưu trữ của nhiệm vụ truy lùng kẻ mạo danh.',
    conditions: 'Đã đóng.',
    requirements: 'Báo cáo truy lùng.',
    starts: iso(-40, 8),
    ends: iso(-33, 23),
    reward: 180,
    mode: 'solo',
    status: 'archived',
    archived: 1,
  });

  /* ------------------------------------------------------- film signups --- */
  const addFilmReg = db.prepare(
    `INSERT INTO film_registrations (film_id, character_id, status, created_at) VALUES (?, ?, ?, datetime('now', ?))`
  );
  addFilmReg.run(film1.id, oc1.id, 'approved', '-2 day');
  addFilmReg.run(film1.id, oc2.id, 'pending', '-1 day');
  addFilmReg.run(film2.id, oc2.id, 'approved', '-6 day');
  addFilmReg.run(film2.id, oc3.id, 'approved', '-6 day');
  addFilmReg.run(film3.id, oc1.id, 'approved', '-20 day');
  addFilmReg.run(film3.id, oc3.id, 'approved', '-20 day');
  addFilmReg.run(film5.id, oc2.id, 'approved', '-1 day');

  const addMissionReg = db.prepare(
    `INSERT INTO mission_registrations (mission_id, character_id, status, completed, created_at) VALUES (?, ?, ?, ?, datetime('now', ?))`
  );
  addMissionReg.run(mission1.id, oc1.id, 'approved', 0, '-1 day');
  addMissionReg.run(mission1.id, oc3.id, 'pending', 0, '-12 hour');
  addMissionReg.run(mission2.id, oc2.id, 'approved', 0, '-1 day');
  addMissionReg.run(mission2.id, oc3.id, 'approved', 0, '-1 day');
  addMissionReg.run(mission3.id, oc3.id, 'approved', 0, '-6 hour');
  addMissionReg.run(mission4.id, oc1.id, 'completed', 1, '-20 day');
  addMissionReg.run(mission4.id, oc2.id, 'completed', 1, '-20 day');

  /* ------------------------------------------------------ film results --- */
  const addResult = db.prepare(
    `INSERT INTO film_results (film_id, character_id, ending, score_main, score_side, score_clues, score_events, score_finish,
       total_score, grade, reward_rt, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`
  );
  const result1 = { score_main: 34, score_side: 15, score_clues: 11, score_events: 12, score_finish: 8 };
  const graded1 = computeFilmScore(result1);
  addResult.run(film3.id, oc1.id, 'good', 34, 15, 11, 12, 8, graded1.total, graded1.grade, 240, 'Mở được phòng chiếu số 4 trước khi hết hồi.', '-10 day');
  const result2 = { score_main: 22, score_side: 12, score_clues: 8, score_events: 9, score_finish: 6 };
  const graded2 = computeFilmScore(result2);
  addResult.run(film3.id, oc3.id, 'normal', 22, 12, 8, 9, 6, graded2.total, graded2.grade, 120, 'Bỏ lỡ manh mối gương vỡ.', '-10 day');

  /* ---------------------------------------------------------- ng runs --- */
  db.prepare(
    `INSERT INTO ng_runs (film_id, run_number, started_at, reason, status, notes, created_at)
     VALUES (?, 1, ?, ?, 'finished', ?, datetime('now', '-14 day'))`
  ).run(film3.id, iso(-24, 20), 'Script Distortion vượt ngưỡng — toàn bộ diễn viên tử vong trước hồi 3.', 'Lượt gốc trước khi khởi chạy lại.');
  db.prepare(
    `INSERT INTO ng_runs (film_id, run_number, started_at, reason, status, notes, created_at)
     VALUES (?, 1, ?, ?, 'active', ?, datetime('now', '-1 day'))`
  ).run(film2.id, iso(-1, 21), 'Diễn viên chính kích hoạt Death Flag sai thứ tự.', 'Quái vật được thiết lập lại theo kịch bản; dị năng sở hữu được giữ nguyên.');

  /* -------------------------------------------------------------- codex --- */
  const insertMonster = db.prepare(
    `INSERT INTO monsters (code, name, image_url, description, origin, abilities, appearance, rules, s_atk, s_def, s_spd, s_int, s_pow, s_rng, total, tier, is_sample)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const monster = (data) => {
    const code = allocCode('ENT', 3);
    const total = data.s.reduce((a, b) => a + b, 0);
    insertMonster.run(
      code,
      data.name,
      data.image,
      data.description,
      data.origin,
      data.abilities,
      data.appearance,
      data.rules,
      ...data.s,
      total,
      monsterTier(total)
    );
  };
  monster({
    name: 'Kẻ Đứng Sau Khung Hình',
    image: IMG.monster1,
    description: 'Thực thể chỉ tồn tại khi có người quay phim. Nó không bao giờ xuất hiện trong khung hình, nhưng luôn ở ngay sau lưng người quay.',
    origin: 'Sinh ra từ những cảnh quay bị cắt bỏ trong quá trình dựng phim.',
    abilities: 'Sao chép chuyển động của người quay chậm hơn 1,5 giây. Không thể bị ghi lại bằng thiết bị.',
    appearance: 'Khi có thiết bị ghi hình đang hoạt động trong khu vực tối.',
    rules: 'Không thể tấn công khi bị nhìn trực tiếp. Rời đi khi thiết bị ghi hình bị tắt hoàn toàn.',
    s: [4, 3, 2, 5, 4, 3],
  });
  monster({
    name: 'Thực Thể Lỗi — Error Entity',
    image: IMG.monster2,
    description: 'Khi kịch bản bị méo quá giới hạn, Error Entity xuất hiện để thanh trừng. Không có cách chống lại được xác nhận.',
    origin: 'Lỗi hệ thống của RETAKE, được ghi nhận lần đầu ở phim cấp X.',
    abilities: 'Xóa sự tồn tại của mục tiêu khỏi kịch bản. Miễn nhiễm mọi dạng tấn công vật lý và dị năng.',
    appearance: 'Khi Script Distortion vượt 80%.',
    rules: 'Chỉ rời đi khi kịch bản được khôi phục. Mọi ghi chép về nó đều bị lỗi định dạng sau 24 giờ.',
    s: [5, 5, 5, 5, 5, 5],
  });
  monster({
    name: 'Người Không Mặt',
    image: IMG.mission4,
    description: 'Một người đàn ông mặc vest, luôn đứng ở cuối hành lang. Khi bị nhìn thẳng, khuôn mặt trở nên trống rỗng.',
    origin: 'Không rõ. Xuất hiện trong hồ sơ của ít nhất bốn phim khác nhau.',
    abilities: 'Gây mất trí nhớ ngắn hạn trong bán kính 5 mét.',
    appearance: 'Hành lang dài hơn 30 mét, đèn nhấp nháy.',
    rules: 'Không tấn công trừ khi bị gọi tên. Không thể vượt qua cửa có gương.',
    s: [2, 4, 3, 3, 2, 2],
  });
  monster({
    name: 'Bầy Nhiễu Sóng',
    image: IMG.film5,
    description: 'Những vệt nhiễu trắng di chuyển theo nhịp. Chúng không tấn công, nhưng làm mất tín hiệu liên lạc và ghi đè ký ức gần.',
    origin: 'Tàn dư của các bản ghi hình bị hỏng.',
    abilities: 'Gây nhiễu mọi thiết bị điện tử, xóa ký ức 30 phút gần nhất.',
    appearance: 'Khu vực có nhiều thiết bị ghi hình cũ.',
    rules: 'Không thể tồn tại ngoài vùng phủ sóng. Tan biến khi nguồn điện bị ngắt.',
    s: [1, 2, 5, 1, 3, 4],
  });

  const insertItem = db.prepare(
    `INSERT INTO items (code, name, image_url, description, usage, conditions, limits, duration, uses, side_effects,
       s_effect, s_range, s_duration, s_uses, s_flex, total, is_sample)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const item = (data) => {
    const code = allocCode('ITM', 3);
    const total = data.s.reduce((a, b) => a + b, 0);
    insertItem.run(code, data.name, data.image, data.description, data.usage, data.conditions, data.limits, data.duration, data.uses, data.side, ...data.s, total);
  };
  item({
    name: 'Vé Bảo Mệnh Trắng',
    image: IMG.item1,
    description: 'Tấm vé giấy trắng in mã hồ sơ của người sở hữu.',
    usage: 'Xóa bỏ một vết thương nhẹ hoặc thay đổi một câu thoại trong kịch bản.',
    conditions: 'Chỉ dùng trong phim đang diễn ra.',
    limits: 'Không dùng được với Death Flag.',
    duration: 'Tức thời',
    uses: '1 lần',
    side: 'Kịch bản ghi nhận bạn đã can thiệp — quái vật chú ý hơn.',
    s: [4, 2, 3, 3, 4],
  });
  item({
    name: 'Vé Bảo Mệnh Đỏ',
    image: IMG.item2,
    description: 'Tấm vé đỏ, cực kỳ quý hiếm, được cấp bởi ban điều hành.',
    usage: 'Vô hiệu hóa một Death Flag và tạo ra một "logic sống sót" mới.',
    conditions: 'Phải được ban điều hành kích hoạt.',
    limits: 'Không dùng được với Error Entity.',
    duration: 'Tức thời',
    uses: '1 lần',
    side: 'Script Distortion tăng mạnh sau khi sử dụng.',
    s: [5, 3, 4, 2, 5],
  });
  item({
    name: 'Máy Ảnh Chụp Ký Ức',
    image: IMG.item1,
    description: 'Máy ảnh cũ, mỗi lần chụp sẽ lưu lại một ký ức của người bị chụp.',
    usage: 'Xem lại ký ức của mục tiêu trong 24 giờ gần nhất.',
    conditions: 'Mục tiêu phải ở trong khung hình.',
    limits: 'Không chụp được thực thể vô hình.',
    duration: 'Ký ức lưu 1 giờ',
    uses: '3 lần',
    side: 'Người chụp mất trí nhớ tương ứng.',
    s: [3, 2, 4, 3, 4],
  });
  item({
    name: 'Đồng Hồ Bị Dừng',
    image: IMG.item2,
    description: 'Chiếc đồng hồ đeo tay luôn chỉ 23:59.',
    usage: 'Trì hoãn một sự kiện bắt buộc trong 60 giây.',
    conditions: 'Chỉ dùng một lần mỗi hồi.',
    limits: 'Không ảnh hưởng tới kết thúc phim.',
    duration: '60 giây',
    uses: '2 lần',
    side: 'Sau khi dùng, đồng hồ chạy ngược trong 10 phút.',
    s: [4, 4, 5, 1, 3],
  });

  const insertAbility = db.prepare(
    `INSERT INTO abilities (code, name, image_url, description, effect, activation, scope, duration, cost, cooldown,
       side_effects, limits, s_power, s_range, s_duration, s_control, s_flex, total, is_sample)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const ability = (data) => {
    const code = allocCode('ABL', 3);
    const total = data.s.reduce((a, b) => a + b, 0);
    insertAbility.run(code, data.name, data.image, data.description, data.effect, data.activation, data.scope, data.duration, data.cost, data.cooldown, data.side, data.limits, ...data.s, total);
  };
  ability({
    name: 'Dịch Chuyển Bóng Tối',
    image: IMG.ability1,
    description: 'Di chuyển tức thời giữa hai vùng tối trong tầm nhìn.',
    effect: 'Dịch chuyển tối đa 15 mét.',
    activation: 'Phải đứng trong vùng tối.',
    scope: '15 mét',
    duration: 'Tức thời',
    cost: '10 Thể chất',
    cooldown: '3 hồi',
    side: 'Mất thính giác 10 giây sau khi dịch chuyển.',
    limits: 'Không dịch chuyển được vào vùng sáng.',
    s: [4, 3, 2, 4, 3],
  });
  ability({
    name: 'Đọc Vị Kịch Bản',
    image: IMG.ability2,
    description: 'Nhìn thấy một dòng kịch bản chưa xảy ra.',
    effect: 'Tiết lộ một sự kiện bắt buộc trong 10 phút tới.',
    activation: 'Cần một vật kỷ niệm của phim.',
    scope: 'Bản thân',
    duration: '10 phút',
    cost: '8 Trí tuệ',
    cooldown: '1 phim',
    side: 'Không thể tiết lộ cho người khác mà không bị trừ RT.',
    limits: 'Không đọc được kịch bản ẩn cấp S.',
    s: [3, 2, 4, 5, 4],
  });
  ability({
    name: 'Tiếng Vọng Tử Thi',
    image: IMG.ability1,
    description: 'Phát ra âm thanh khiến thực thể khựng lại.',
    effect: 'Làm chậm mục tiêu 50% trong 5 giây.',
    activation: 'Phải có vật thể chết gần đó.',
    scope: '10 mét',
    duration: '5 giây',
    cost: '12 Thể chất',
    cooldown: '2 hồi',
    side: 'Thu hút mọi thực thể trong bán kính 30 mét.',
    limits: 'Không tác dụng với Error Entity.',
    s: [5, 4, 3, 2, 3],
  });
  ability({
    name: 'Lá Chắn Ký Ức',
    image: IMG.ability2,
    description: 'Tạo một lớp chắn bằng ký ức của chính mình.',
    effect: 'Chặn một đòn tấn công hoặc một lần xóa ký ức.',
    activation: 'Phải nhớ rõ một ký ức cụ thể.',
    scope: 'Bản thân và 1 người bên cạnh',
    duration: '1 đòn',
    cost: 'Ký ức bị chặn',
    cooldown: '1 phim',
    side: 'Ký ức dùng làm lá chắn sẽ biến mất vĩnh viễn.',
    limits: 'Không chặn được đòn của Error Entity.',
    s: [3, 5, 4, 4, 3],
  });

  /* -------------------------------------------------------- achievements --- */
  const insertAchievement = db.prepare(
    'INSERT INTO achievements (code, name, description, icon, is_sample) VALUES (?, ?, ?, ?, 1)'
  );
  const achievement = (name, description, icon) => {
    const code = allocCode('ACH', 3);
    insertAchievement.run(code, name, description, icon);
    return db.prepare('SELECT * FROM achievements WHERE code = ?').get(code);
  };
  const ach1 = achievement('Người Sống Sót', 'Hoàn thành một phim mà không kích hoạt Death Flag.', '🎖');
  const ach3 = achievement('Hidden Ending Đầu Tiên', 'Đạt Hidden Ending trong một phim cấp B trở lên.', '🕯');
  const ach5 = achievement('Nhà Sưu Tầm Dị Vật', 'Sở hữu từ ba vật phẩm trở lên trong kho dữ liệu cá nhân.', '🧿');
  achievement('Kẻ Phá Kịch Bản', 'Tạo ra một thay đổi kịch bản được hệ thống ghi nhận.', '🌀');
  achievement('Trung Thành Với Đoàn Đội', 'Tham gia ít nhất năm hoạt động cùng một đoàn đội.', '🤝');

  const grantAch = db.prepare(
    'INSERT INTO character_achievements (character_id, achievement_id, note, awarded_by) VALUES (?, ?, ?, ?)'
  );
  grantAch.run(oc1.id, ach1.id, 'Phim Người Thứ Bảy.', admin.id);
  grantAch.run(oc1.id, ach3.id, 'Hidden Ending phim Vũ Điệu Của Kẻ Chết.', admin.id);
  grantAch.run(oc2.id, ach1.id, 'Chuỗi ba lượt NG liên tiếp.', admin.id);
  grantAch.run(oc3.id, ach5.id, 'Sở hữu 3 dị vật.', admin.id);

  const items = db.prepare('SELECT * FROM items ORDER BY id').all();
  const abilities = db.prepare('SELECT * FROM abilities ORDER BY id').all();
  db.prepare('INSERT INTO character_items (character_id, item_id, note, granted_by) VALUES (?, ?, ?, ?)').run(
    oc1.id,
    items[0].id,
    'Cấp sau phim Người Thứ Bảy.',
    admin.id
  );
  db.prepare('INSERT INTO character_items (character_id, item_id, note, granted_by) VALUES (?, ?, ?, ?)').run(
    oc2.id,
    items[1].id,
    'Đổi bằng RT.',
    admin.id
  );
  db.prepare('INSERT INTO character_abilities (character_id, ability_id, note, granted_by) VALUES (?, ?, ?, ?)').run(
    oc1.id,
    abilities[0].id,
    'Thức tỉnh trong lượt NG.',
    admin.id
  );
  db.prepare('INSERT INTO character_abilities (character_id, ability_id, note, granted_by) VALUES (?, ?, ?, ?)').run(
    oc3.id,
    abilities[1].id,
    'Cấp theo quy chế.',
    admin.id
  );

  /* ----------------------------------------------------------------- RT --- */
  const addRt = db.prepare(
    `INSERT INTO rt_transactions (user_id, character_id, amount, kind, reason, actor_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now', ?))`
  );
  addRt.run(player1.id, oc1.id, 240, 'film', 'Kết thúc phim FILM-003 — Good Ending', admin.id, '-10 day');
  addRt.run(player1.id, oc1.id, 320, 'roleplay', 'Roleplay #12 — 320 chữ hợp lệ', admin.id, '-7 day');
  addRt.run(player1.id, oc1.id, -50, 'purchase', 'Mua Vé Bảo Mệnh Trắng', admin.id, '-5 day');
  addRt.run(player1.id, oc1.id, 150, 'mission', 'Hoàn thành MS-004 — Điều Tra Tiếng Khóc Trong Hầm', admin.id, '-11 day');
  addRt.run(player2.id, oc2.id, 180, 'roleplay', 'Roleplay #21 — 180 chữ hợp lệ', admin.id, '-6 day');
  addRt.run(player2.id, oc2.id, 200, 'mission', 'Hoàn thành MS-004', admin.id, '-11 day');
  addRt.run(player3.id, oc3.id, 120, 'film', 'Kết thúc phim FILM-003 — Normal Ending', admin.id, '-10 day');
  addRt.run(player3.id, oc3.id, 90, 'roleplay', 'Roleplay #8 — 90 chữ hợp lệ', admin.id, '-3 day');
  addRt.run(player4.id, oc4.id, 60, 'roleplay', 'Roleplay #2 — 60 chữ hợp lệ', admin.id, '-2 day');
  db.prepare('UPDATE users SET rt_balance = (SELECT COALESCE(SUM(amount),0) FROM rt_transactions WHERE user_id = users.id)').run();

  /* ------------------------------------------------------ announcements --- */
  const addAnnouncement = db.prepare(
    'INSERT INTO announcements (title, body, level, pinned, author_id, created_at) VALUES (?, ?, ?, ?, ?, datetime(\'now\', ?))'
  );
  addAnnouncement.run(
    'Bảo trì hệ thống RETAKE',
    'Hệ thống sẽ tạm ngưng nhận đăng ký phim trong 30 phút vào 02:00 ngày mai để đồng bộ kho dữ liệu. Dữ liệu RT và hồ sơ không bị ảnh hưởng.',
    'warning',
    1,
    admin.id,
    '-4 hour'
  );
  addAnnouncement.run(
    'Mở đăng ký phim Đêm Không Có Bình Minh',
    'Phim cấp B đã mở đăng ký đến hết ngày thứ Sáu. Ưu tiên hồ sơ có Trí tuệ từ 30 trở lên.',
    'info',
    0,
    admin.id,
    '-1 day'
  );
  addAnnouncement.run(
    'Quy chế RT có hiệu lực',
    'Tỷ lệ quy đổi giữ nguyên 1 chữ = 1 RT. Bài roleplay phải có nội dung IC thực tế, không tính OOC, spam hoặc ký tự lặp.',
    'info',
    0,
    admin.id,
    '-3 day'
  );

  /* ---------------------------------------------------- notifications --- */
  notify(player1.id, 'Hồ sơ OC đã được duyệt', 'Hồ sơ OC-0001 — Lâm Tử Hàn đã được duyệt.', 'character', `/characters/${oc1.code}`);
  notify(player1.id, 'Đăng ký phim được duyệt', 'Bạn đã được duyệt vào phim FILM-001 — Đêm Không Có Bình Minh.', 'film', `/films/${film1.code}`);
  notify(player1.id, 'Bạn được cộng RT', '+240 RT — Kết thúc phim FILM-003 — Good Ending.', 'rt', '/account/rt');
  notify(player4.id, 'Hồ sơ đang chờ duyệt', 'Hồ sơ OC-0004 đang chờ ban quản trị xét duyệt.', 'character', `/characters/${oc4.code}`);

  /* ------------------------------------------------------------ support --- */
  const ticketCode = allocCode('SUP', 4);
  const ticketId = db
    .prepare('INSERT INTO support_tickets (code, user_id, category, subject, body) VALUES (?, ?, ?, ?, ?)')
    .run(
      ticketCode,
      player2.id,
      'rt',
      'Kiểm tra RT bài roleplay #21',
      'Bài roleplay #21 dài 240 chữ nhưng tài khoản chỉ được cộng 180 RT. Nhờ ban quản trị kiểm tra lại.'
    ).lastInsertRowid;
  db.prepare('INSERT INTO support_replies (ticket_id, author_id, body) VALUES (?, ?, ?)').run(
    ticketId,
    player2.id,
    'Bổ sung: bài viết có 60 chữ OOC, mình đã trừ ra khi đối chiếu.'
  );

  /* -------------------------------------------------------------- audit --- */
  audit(admin.id, 'character.review', 'characters', oc1.id, { status: 'pending' }, { status: 'approved' }, 'Hồ sơ hợp lệ.');
  audit(admin.id, 'rt.adjust', 'users', player1.id, { rt_balance: 0 }, { rt_balance: 240 }, 'Kết thúc phim FILM-003.');
  audit(admin.id, 'film.result', 'film_results', 1, null, { film: film3.code, character: oc1.code, ending: 'good', total: 80, grade: 'Rất cao' });
  audit(admin.id, 'settings.update', 'settings', 'global', { version: 'v0.9.0' }, { version: 'v1.0.0' });

  console.log('[seed] Dữ liệu mẫu đã được tạo.');
  console.log(`[seed] Admin: admin@gha.retake / GhaAdmin!2025`);
  console.log(`[seed] Player: player@gha.retake / GhaPlayer!2025`);
}

export function seedIfEmpty() {
  const users = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (users > 0) return false;
  seed(false);
  return true;
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  seed(process.argv.includes('--force'));
}
