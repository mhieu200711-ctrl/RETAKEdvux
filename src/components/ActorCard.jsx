import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';

const W = 900;
const H = 560;

const hash = (text = '') => {
  let value = 7;
  for (let i = 0; i < text.length; i += 1) value = (value * 31 + text.charCodeAt(i)) % 100000;
  return value;
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

export default function ActorCard({ character, teamName }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const canvas = canvasRef.current;
      if (!canvas || !character) return;
      setDrawing(true);
      // The card is drawn with the RETAKE typefaces, so wait for those exact faces
      // before painting; otherwise canvas text falls back to a generic font and the
      // exported PNG no longer matches the site's typography.
      const faces = [
        '600 13px "IBM Plex Mono"',
        '500 11px "IBM Plex Mono"',
        '600 11px "IBM Plex Mono"',
        '500 10px "IBM Plex Mono"',
        '600 14px "IBM Plex Mono"',
        '500 9px "IBM Plex Mono"',
        '600 48px "IBM Plex Mono"',
        '700 34px "Be Vietnam Pro"',
        '600 15px "Be Vietnam Pro"',
      ];
      try {
        await Promise.all(faces.map((face) => document.fonts.load(face, 'RETAKE 0123456789')));
        await document.fonts.ready;
      } catch {
        /* fonts optional */
      }
      const avatar = await loadImage(character.avatar_url);
      if (cancelled) return;

      const dpr = 2;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      // background
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#071120');
      bg.addColorStop(0.55, '#050a13');
      bg.addColorStop(1, '#0b0a1c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // grid
      ctx.strokeStyle = 'rgba(90,190,230,0.07)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // glow blobs
      const glow = ctx.createRadialGradient(120, 60, 10, 120, 60, 320);
      glow.addColorStop(0, 'rgba(60,230,255,0.18)');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      const glow2 = ctx.createRadialGradient(W - 80, H - 60, 10, W - 80, H - 60, 320);
      glow2.addColorStop(0, 'rgba(163,130,255,0.16)');
      glow2.addColorStop(1, 'transparent');
      ctx.fillStyle = glow2;
      ctx.fillRect(0, 0, W, H);

      // frame
      ctx.strokeStyle = 'rgba(60,230,255,0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(16, 16, W - 32, H - 32);
      ctx.strokeStyle = 'rgba(60,230,255,0.9)';
      ctx.lineWidth = 2;
      const corner = 26;
      [[16, 16, 1, 1], [W - 16, 16, -1, 1], [16, H - 16, 1, -1], [W - 16, H - 16, -1, -1]].forEach(([x, y, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(x + dx * corner, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + dy * corner);
        ctx.stroke();
      });

      // header
      ctx.fillStyle = '#3ce6ff';
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.letterSpacing = '4px';
      ctx.fillText('RETAKE', 44, 58);
      ctx.fillStyle = 'rgba(190,215,235,0.65)';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.letterSpacing = '3px';
      ctx.fillText('GHA · ACTOR IDENTIFICATION', 44, 78);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(163,130,255,0.85)';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillText('CASTING DIVISION // RETAKE', W - 44, 58);
      ctx.fillStyle = 'rgba(140,165,190,0.6)';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillText('LEVEL 07 · EYES ONLY', W - 44, 78);
      ctx.textAlign = 'left';
      ctx.letterSpacing = '0px';

      // avatar
      const ax = 44;
      const ay = 104;
      const aw = 232;
      const ah = 306;
      ctx.save();
      roundRect(ctx, ax, ay, aw, ah, 14);
      ctx.clip();
      ctx.fillStyle = '#0b1828';
      ctx.fillRect(ax, ay, aw, ah);
      if (avatar) {
        const scale = Math.max(aw / avatar.width, ah / avatar.height);
        const dw = avatar.width * scale;
        const dh = avatar.height * scale;
        ctx.drawImage(avatar, ax + (aw - dw) / 2, ay + (ah - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = 'rgba(140,190,220,0.4)';
        ctx.font = '600 48px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText((character.name || 'OC').slice(0, 2).toUpperCase(), ax + aw / 2, ay + ah / 2);
        ctx.textAlign = 'left';
      }
      const fade = ctx.createLinearGradient(0, ay + ah - 90, 0, ay + ah);
      fade.addColorStop(0, 'transparent');
      fade.addColorStop(1, 'rgba(4,8,15,0.9)');
      ctx.fillStyle = fade;
      ctx.fillRect(ax, ay + ah - 90, aw, 90);
      ctx.restore();
      ctx.strokeStyle = 'rgba(60,230,255,0.4)';
      ctx.lineWidth = 1;
      roundRect(ctx, ax, ay, aw, ah, 14);
      ctx.stroke();

      // identity block
      const x = 310;
      ctx.fillStyle = 'rgba(140,165,190,0.7)';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.letterSpacing = '3px';
      ctx.fillText('TÊN DIỄN VIÊN / CHARACTER', x, 118);
      ctx.letterSpacing = '0px';
      ctx.fillStyle = '#f0f9ff';
      ctx.font = '700 34px "Be Vietnam Pro", sans-serif';
      const name = character.name || 'Chưa đặt tên';
      ctx.fillText(name.length > 20 ? `${name.slice(0, 20)}…` : name, x, 156);

      ctx.fillStyle = '#3ce6ff';
      ctx.font = '600 14px "IBM Plex Mono", monospace';
      ctx.fillText(character.code || 'OC-0000', x, 180);

      // fields
      const fields = [
        ['TUỔI', character.age != null ? String(character.age) : '—'],
        ['GIỚI TÍNH', character.gender || '—'],
        ['NGÀY SINH', character.birthday || '—'],
        ['ĐOÀN ĐỘI', teamName || 'Chưa tham gia'],
      ];
      fields.forEach(([label, value], index) => {
        const col = index % 2;
        const row = Math.floor(index / 2);
        const fx = x + col * 262;
        const fy = 220 + row * 62;
        ctx.fillStyle = 'rgba(140,165,190,0.65)';
        ctx.font = '500 9px "IBM Plex Mono", monospace';
        ctx.letterSpacing = '2px';
        ctx.fillText(label, fx, fy);
        ctx.letterSpacing = '0px';
        ctx.fillStyle = '#dbeaf7';
        ctx.font = '600 15px "Be Vietnam Pro", sans-serif';
        const text = String(value);
        ctx.fillText(text.length > 20 ? `${text.slice(0, 20)}…` : text, fx, fy + 21);
      });

      // stats
      const stats = [
        ['THỂ CHẤT', character.phy, '#3ce6ff'],
        ['TRÍ TUỆ', character.intel, '#7fa6ff'],
        ['MAY MẮN', character.luck, '#a382ff'],
      ];
      stats.forEach(([label, value, color], index) => {
        const sy = 348 + index * 26;
        ctx.fillStyle = 'rgba(140,165,190,0.7)';
        ctx.font = '500 9px "IBM Plex Mono", monospace';
        ctx.letterSpacing = '2px';
        ctx.fillText(label, x, sy + 8);
        ctx.letterSpacing = '0px';
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        roundRect(ctx, x + 78, sy, 150, 6, 3);
        ctx.fill();
        ctx.fillStyle = color;
        roundRect(ctx, x + 78, sy, Math.max(4, (Number(value) / 60) * 150), 6, 3);
        ctx.fill();
        ctx.fillStyle = '#dbeaf7';
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(String(value ?? '—'), x + 250, sy + 8);
        ctx.textAlign = 'left';
      });

      // footer strip
      ctx.fillStyle = 'rgba(4,9,16,0.75)';
      ctx.fillRect(16, H - 96, W - 32, 80);
      ctx.strokeStyle = 'rgba(60,230,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(16, H - 96);
      ctx.lineTo(W - 16, H - 96);
      ctx.stroke();

      // barcode
      const seed = hash(character.code || character.name);
      let bx = 44;
      for (let i = 0; i < 46; i += 1) {
        const width = ((seed >> i % 12) & 3) + 1;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(60,230,255,0.75)' : 'rgba(210,230,245,0.55)';
        ctx.fillRect(bx, H - 78, width, 34);
        bx += width + 3;
      }
      ctx.fillStyle = 'rgba(150,180,205,0.75)';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.letterSpacing = '2px';
      ctx.fillText('ISSUED BY RETAKE CASTING DIVISION · GHA OPERATIONS', 44, H - 32);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(163,130,255,0.8)';
      ctx.fillText(`SERIAL ${character.code || 'OC-0000'}`, W - 44, H - 32);
      ctx.textAlign = 'left';
      ctx.letterSpacing = '0px';

      setDrawing(false);
    };
    draw();
    return () => {
      cancelled = true;
    };
  }, [character, teamName]);

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${character.code || 'actor-card'}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, 'image/png');
  };

  return (
    <div className="actor-card-wrap">
      <canvas ref={canvasRef} className="actor-card-canvas" style={{ aspectRatio: '900 / 560' }} aria-label="Thẻ diễn viên" />
      <button type="button" className="btn btn-sm" onClick={download} disabled={drawing}>
        <Download size={14} /> Tải thẻ diễn viên (PNG)
      </button>
    </div>
  );
}
