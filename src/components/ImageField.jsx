import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { Field, SmartImage, useToast } from './ui.jsx';

export default function ImageField({ label, value, onChange, hint = 'JPG, PNG, WEBP hoặc GIF · tối đa 4MB' }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const pick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error('Ảnh vượt quá giới hạn 4MB.');
      return;
    }
    setBusy(true);
    try {
      const result = await api.upload(file);
      onChange(result.url);
      toast.success('Đã tải ảnh lên.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Field label={label} hint={hint}>
      <div className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
        <div className="thumb-media" style={{ width: 58, height: 58, flex: 'none' }}>
          {value ? <SmartImage src={value} alt={label} label="ẢNH" /> : null}
        </div>
        <div className="stack-sm" style={{ flex: 1, gap: 8 }}>
          <input
            className="input"
            value={value || ''}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Dán URL ảnh hoặc tải tệp lên"
          />
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => inputRef.current?.click()} disabled={busy}>
              <ImagePlus size={14} /> {busy ? 'Đang tải…' : 'Tải ảnh lên'}
            </button>
            {value && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => onChange('')}>
                <X size={14} /> Gỡ
              </button>
            )}
          </div>
        </div>
      </div>
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={pick} />
    </Field>
  );
}
