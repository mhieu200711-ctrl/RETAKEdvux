import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Dices, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import ImageField from '../components/ImageField.jsx';
import {
  Alert,
  Avatar,
  Badge,
  Field,
  Loader,
  Meter,
  Panel,
  SectionHead,
  useToast,
} from '../components/ui.jsx';

export default function CreateCharacter() {
  const { character, refresh } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    age: '',
    gender: '',
    birthday: '',
    bio: '',
    avatar_url: '',
    cover_url: '',
    fb_url: '',
    privacy: 'members',
  });

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await api.post('/characters', form);
      setCreated(result.character);
      toast.success('Hồ sơ đã được gửi duyệt.');
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    const total = created.phy + created.intel + created.luck;
    return (
      <div className="stack" style={{ maxWidth: 720, margin: '0 auto' }}>
        <SectionHead kicker="HỒ SƠ ĐÃ KHỞI TẠO" title="Chỉ số khởi đầu" desc="Hệ thống phân bổ ngẫu nhiên 100 điểm. Người chơi không thể tự chọn hoặc chỉnh sửa kết quả ban đầu." />
        <Panel tech>
          <div className="row" style={{ gap: 16, marginBottom: 18 }}>
            <Avatar src={created.avatar_url} name={created.name} size="lg" />
            <div>
              <span className="code-chip">{created.code}</span>
              <h2 style={{ marginTop: 6 }}>{created.name}</h2>
              <Badge tone="warn">CHỜ DUYỆT</Badge>
            </div>
          </div>
          <div className="stack-sm">
            <Meter label="Thể chất" value={created.phy} max={100} />
            <Meter label="Trí tuệ" value={created.intel} max={100} tone="violet" />
            <Meter label="May mắn" value={created.luck} max={100} tone="warn" />
          </div>
          <div className="between" style={{ marginTop: 14 }}>
            <span className="small dim">Tổng chỉ số</span>
            <span className="mono" style={{ fontSize: '1.2rem' }}>{total}/100</span>
          </div>
          <div className="divider" style={{ margin: '16px 0' }} />
          <Alert tone="warn">
            Hồ sơ cần được ban quản trị duyệt trước khi tham gia phim, nhiệm vụ và sự kiện.
          </Alert>
          <div className="row-wrap" style={{ marginTop: 16 }}>
            <Link to={`/characters/${created.code}`} className="btn btn-primary">Xem hồ sơ công khai</Link>
            <Link to="/account/character" className="btn btn-ghost">Quản lý hồ sơ OC</Link>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="stack" style={{ maxWidth: 860, margin: '0 auto' }}>
      <SectionHead
        kicker="KHỞI TẠO NHÂN VẬT"
        title={character ? 'Tạo hồ sơ OC mới' : 'Tạo hồ sơ nhân vật đầu tiên'}
        desc="Ba chỉ số Thể chất, Trí tuệ và May mắn sẽ được hệ thống phân bổ ngẫu nhiên với tổng 100 điểm ngay khi tạo hồ sơ."
      />

      <div className="grid-2">
        <Panel kicker="THÔNG TIN CƠ BẢN" title="Hồ sơ nhân vật">
          <form onSubmit={submit} className="stack-sm" id="character-form">
            {error && <Alert tone="danger">{error}</Alert>}
            <Field label="Tên nhân vật">
              <input
                className="input"
                name="name"
                required
                maxLength={80}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Tên OC dùng trong RETAKE"
              />
            </Field>
            <div className="form-grid">
              <Field label="Tuổi">
                <input
                  className="input"
                  type="number"
                  name="age"
                  min="0"
                  max="9999"
                  value={form.age}
                  onChange={(event) => setForm({ ...form, age: event.target.value })}
                />
              </Field>
              <Field label="Giới tính">
                <input
                  className="input"
                  name="gender"
                  value={form.gender}
                  onChange={(event) => setForm({ ...form, gender: event.target.value })}
                  placeholder="Nam / Nữ / Khác"
                />
              </Field>
            </div>
            <Field label="Ngày sinh">
              <input
                className="input"
                type="date"
                name="birthday"
                value={form.birthday}
                onChange={(event) => setForm({ ...form, birthday: event.target.value })}
              />
            </Field>
            <Field label="Tiểu sử" hint="Không giới hạn số chữ. Hỗ trợ xuống dòng.">
              <textarea
                className="textarea"
                name="bio"
                rows={7}
                value={form.bio}
                onChange={(event) => setForm({ ...form, bio: event.target.value })}
                placeholder="Xuất thân, tính cách, quá khứ trong RETAKE…"
              />
            </Field>
            <Field label="Liên kết Facebook">
              <input
                className="input"
                value={form.fb_url}
                onChange={(event) => setForm({ ...form, fb_url: event.target.value })}
                placeholder="https://facebook.com/…"
              />
            </Field>
            <Field label="Phạm vi hiển thị hồ sơ">
              <select className="select" value={form.privacy} onChange={(event) => setForm({ ...form, privacy: event.target.value })}>
                <option value="public">Công khai</option>
                <option value="members">Chỉ thành viên</option>
                <option value="private">Riêng tư</option>
              </select>
            </Field>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? 'ĐANG KHỞI TẠO…' : 'GỬI HỒ SƠ DUYỆT'}
            </button>
          </form>
        </Panel>

        <div className="stack">
          <Panel kicker="HÌNH ẢNH" title="Ảnh đại diện và ảnh bìa">
            <div className="stack-sm">
              <ImageField label="Ảnh đại diện" value={form.avatar_url} onChange={(url) => setForm({ ...form, avatar_url: url })} />
              <ImageField label="Ảnh bìa" value={form.cover_url} onChange={(url) => setForm({ ...form, cover_url: url })} />
            </div>
          </Panel>

          <Panel kicker="CƠ CHẾ CHỈ SỐ" title="Phân bổ ngẫu nhiên">
            <div className="stack-sm">
              <div className="row" style={{ gap: 10 }}>
                <Dices size={18} style={{ color: 'var(--cyan)' }} />
                <span className="small dim">Tổng 100 điểm chia cho ba chỉ số, mỗi chỉ số trong khoảng 15–55.</span>
              </div>
              <Alert tone="warn">
                <ShieldAlert size={14} style={{ display: 'inline', marginRight: 6 }} />
                Không có ô nhập chỉ số. Mọi thay đổi sau này chỉ do quản trị thực hiện và được ghi nhật ký.
              </Alert>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
