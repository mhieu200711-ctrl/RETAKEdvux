import { useState } from 'react';
import { Download, Save } from 'lucide-react';
import { api } from '../../lib/api.js';
import ImageField from '../../components/ImageField.jsx';
import { Alert, Field, Panel, useToast } from '../../components/ui.jsx';

const FIELDS = [
  { key: 'site_tagline', label: 'Câu giới thiệu trang chủ', type: 'text' },
  { key: 'hero_image', label: 'Ảnh nền trang chủ', type: 'image' },
  { key: 'ops_status', label: 'Trạng thái vận hành', type: 'select', options: ['ONLINE', 'DEGRADED', 'MAINTENANCE'] },
  { key: 'music_url', label: 'URL nhạc nền', type: 'url', hint: 'Để trống nếu chưa có. Người dùng phải bấm phát, không tự động phát.' },
  { key: 'music_label', label: 'Tên bản nhạc', type: 'text' },
  { key: 'contact_email', label: 'Email liên hệ', type: 'text' },
  { key: 'facebook_url', label: 'Facebook Group', type: 'url' },
  { key: 'discord_url', label: 'Discord', type: 'url' },
  { key: 'version', label: 'Phiên bản website', type: 'text' },
];

export default function SettingsPanel({ meta, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ ...meta.settings });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.put('/admin/settings', form);
      onSaved?.();
      toast.success('Đã lưu cấu hình.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="split">
      <Panel kicker="CẤU HÌNH HỆ THỐNG" title="Nhận diện và vận hành">
        <form onSubmit={save} className="stack-sm">
          {error && <Alert tone="danger">{error}</Alert>}
          {FIELDS.map((field) => {
            if (field.type === 'image') {
              return (
                <div key={field.key}>
                  <div className="field-label" style={{ marginBottom: 6 }}>{field.label}</div>
                  <ImageField label="" value={form[field.key] || ''} onChange={(url) => setForm({ ...form, [field.key]: url })} />
                </div>
              );
            }
            return (
              <Field key={field.key} label={field.label} hint={field.hint}>
                {field.type === 'select' ? (
                  <select className="select" value={form[field.key] || ''} onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}>
                    {field.options.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="input"
                    type={field.type === 'url' ? 'url' : 'text'}
                    value={form[field.key] || ''}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                  />
                )}
              </Field>
            );
          })}
          <button className="btn btn-primary" type="submit" disabled={busy}>
            <Save size={14} /> {busy ? 'ĐANG LƯU…' : 'LƯU CẤU HÌNH'}
          </button>
        </form>
      </Panel>

      <div className="stack">
        <Panel kicker="DỮ LIỆU" title="Sao lưu cơ sở dữ liệu">
          <p className="small dim" style={{ marginBottom: 12 }}>
            Tải bản sao lưu SQLite hiện tại. Nên sao lưu định kỳ trước các đợt cập nhật dữ liệu lớn.
          </p>
          <a className="btn" href="/api/admin/backup">
            <Download size={14} /> TẢI BẢN SAO LƯU
          </a>
        </Panel>

        <Panel kicker="PHÂN QUYỀN" title="Vai trò quản trị">
          <p className="small dim">
            Phân quyền được quản lý trong mục <strong>Tài khoản</strong>. Các vai trò: Quản trị viên, Quản lý phim,
            Quản lý nhiệm vụ, Quản lý tài khoản, Quản lý dữ liệu. Mỗi vai trò chỉ truy cập được nhóm chức năng tương ứng.
          </p>
        </Panel>

        <Panel kicker="BẢO MẬT" title="Nguyên tắc">
          <ul className="rule-list small">
            <li>Mật khẩu lưu dưới dạng băm scrypt kèm muối riêng.</li>
            <li>Phân quyền kiểm tra ở máy chủ cho mọi API quản trị.</li>
            <li>Nhật ký ghi lại giá trị trước và sau mỗi thay đổi quan trọng.</li>
            <li>Dữ liệu RT, thành tích, phim đã kết thúc không bị xóa vĩnh viễn.</li>
          </ul>
        </Panel>
      </div>
    </div>
  );
}
