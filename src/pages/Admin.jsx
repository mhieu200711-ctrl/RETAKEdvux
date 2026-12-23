import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Clapperboard,
  Coins,
  Database,
  FileStack,
  LayoutDashboard,
  LifeBuoy,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  Users,
  Award,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Alert, Badge, Loader, SectionHead, useToast } from '../components/ui.jsx';
import { ROLE_LABEL } from '../lib/format.js';
import Overview from './admin/Overview.jsx';
import CollectionManager from './admin/CollectionManager.jsx';
import FilmWorkbench from './admin/FilmWorkbench.jsx';
import RtDesk from './admin/RtDesk.jsx';
import SupportDesk from './admin/SupportDesk.jsx';
import AuditPanel from './admin/AuditPanel.jsx';
import SettingsPanel from './admin/SettingsPanel.jsx';

const RAIL = [
  {
    group: 'Điều hành',
    items: [
      { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
      { key: 'rt', label: 'Quản lý RT', icon: Coins, roles: ['admin', 'account_manager'] },
      { key: 'support', label: 'Hỗ trợ', icon: LifeBuoy },
    ],
  },
  {
    group: 'Hồ sơ & thành viên',
    items: [
      { key: 'characters', label: 'Duyệt hồ sơ OC', icon: Users, collection: 'characters' },
      { key: 'teams', label: 'Đoàn đội', icon: Shield, collection: 'teams' },
      { key: 'users', label: 'Tài khoản', icon: Users, collection: 'users' },
    ],
  },
  {
    group: 'Phim & hoạt động',
    items: [
      { key: 'films', label: 'Phim & đăng ký', icon: Clapperboard, roles: ['admin', 'film_manager'] },
      { key: 'films-catalog', label: 'Danh mục phim', icon: FileStack, collection: 'films' },
      { key: 'missions', label: 'Nhiệm vụ & sự kiện', icon: Sparkles, collection: 'missions' },
    ],
  },
  {
    group: 'Kho dữ liệu',
    items: [
      { key: 'monsters', label: 'Quái vật', icon: Database, collection: 'monsters' },
      { key: 'items', label: 'Vật phẩm', icon: Database, collection: 'items' },
      { key: 'abilities', label: 'Dị năng', icon: Database, collection: 'abilities' },
      { key: 'achievements', label: 'Thành tích', icon: Award, collection: 'achievements' },
    ],
  },
  {
    group: 'Hệ thống',
    items: [
      { key: 'announcements', label: 'Thông báo chung', icon: Sparkles, collection: 'announcements' },
      { key: 'audit', label: 'Nhật ký quản trị', icon: ScrollText, roles: ['admin'] },
      { key: 'settings', label: 'Cấu hình', icon: Settings, roles: ['admin'] },
    ],
  },
];

const COLLECTION_TABS = {
  'films-catalog': 'films',
};

export default function Admin() {
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');
  const tab = params.get('tab') || 'overview';

  useEffect(() => {
    api
      .get('/admin/meta')
      .then(setMeta)
      .catch((err) => setError(err.message));
  }, []);

  const collections = useMemo(
    () => Object.fromEntries((meta?.collections ?? []).map((item) => [item.key, item])),
    [meta]
  );

  const go = (key) => {
    const next = new URLSearchParams(params);
    next.set('tab', key);
    if (key !== 'films') next.delete('film');
    setParams(next, { replace: false });
  };

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!meta) return <Loader label="ĐANG XÁC THỰC QUYỀN ĐIỀU HÀNH" />;

  const allowed = (item) => {
    if (item.roles) return item.roles.includes(user.role);
    if (item.collection) return !!collections[item.collection];
    return true;
  };

  const current = RAIL.flatMap((group) => group.items).find((item) => item.key === tab);
  const collectionKey = COLLECTION_TABS[tab] ?? (current?.collection || null);

  return (
    <div className="stack">
      <SectionHead
        kicker="TRUNG TÂM ĐIỀU HÀNH"
        title="Bảng quản trị GHA"
        desc={`Vai trò hiện tại: ${ROLE_LABEL[user.role] || user.role}. Mọi thao tác quan trọng đều được ghi vào nhật ký quản trị.`}
        actions={<Badge tone="violet">{meta.role_label}</Badge>}
      />

      <div className="admin-shell">
        <nav className="admin-rail" aria-label="Điều hướng quản trị">
          {RAIL.map((group) => {
            const items = group.items.filter(allowed);
            if (!items.length) return null;
            return (
              <div key={group.group}>
                <div className="admin-rail-group">{group.group}</div>
                {items.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={tab === item.key ? 'is-active' : ''}
                    onClick={() => go(item.key)}
                  >
                    <item.icon />
                    {item.label}
                  </button>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="admin-main">
          {tab === 'overview' && <Overview onNavigate={go} />}
          {tab === 'rt' && <RtDesk />}
          {tab === 'support' && <SupportDesk />}
          {tab === 'audit' && <AuditPanel />}
          {tab === 'settings' && <SettingsPanel meta={meta} onSaved={() => toast.success('Đã lưu cấu hình.')} />}
          {tab === 'films' && <FilmWorkbench initialFilm={params.get('film')} />}
          {collectionKey && collections[collectionKey] && (
            <CollectionManager
              key={collectionKey}
              collection={collections[collectionKey]}
              collections={collections}
              onChanged={() => api.get('/admin/meta').then(setMeta).catch(() => {})}
            />
          )}
          {tab !== 'overview' &&
            tab !== 'rt' &&
            tab !== 'support' &&
            tab !== 'audit' &&
            tab !== 'settings' &&
            tab !== 'films' &&
            !collectionKey && <Alert tone="warn">Mục quản lý này không tồn tại hoặc bạn không có quyền truy cập.</Alert>}
        </div>
      </div>
    </div>
  );
}
