import { useEffect, useRef, useState } from 'react';
import { SceneConfig, BannerDoc, BannerItem, Orientation } from '../../lib/types';

export default function BannerView({ cfg, orientation }: { cfg: SceneConfig; orientation: Orientation }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const doc = cfg.banner;
  if (!doc) return <div className="zl-empty">Banner vazio</div>;

  const scale = box.w && box.h ? Math.min(box.w / doc.w, box.h / doc.h) : 0.2;

  const bgCss = doc.bg_type === 'color' ? doc.bg_color
    : doc.bg_type === 'gradient' ? doc.bg_gradient
      : `url(${doc.bg_image}) center/cover no-repeat`;

  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, background: cfg.bg || '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <div className="bv-scale" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <div className="bv-canvas" style={{ width: doc.w, height: doc.h, background: bgCss }}>
          {doc.items.map((it) => <BannerItemView key={it.id} it={it} />)}
        </div>
      </div>
    </div>
  );
}

function BannerItemView({ it }: { it: BannerItem }) {
  return (
    <div style={{
      position: 'absolute', left: it.x, top: it.y, width: it.w, height: it.h,
      transform: `rotate(${it.rotate}deg)`, opacity: it.opacity / 100,
      animation: it.anim_loop && it.anim_loop !== 'none'
        ? `loop${cap(it.anim_loop)} ${it.anim_speed || 2}s ease-in-out infinite`
        : it.anim_in && it.anim_in !== 'none'
          ? `in${cap(it.anim_in)} ${it.anim_speed || 0.6}s ${it.anim_delay || 0}s cubic-bezier(.22,1,.36,1) both`
          : undefined
    }}>
      {it.kind === 'text' && (
        <div style={{
          width: '100%', height: '100%', display: 'flex', alignItems: 'center',
          justifyContent: it.align === 'left' ? 'flex-start' : it.align === 'right' ? 'flex-end' : 'center',
          fontFamily: `'${it.font_family}', sans-serif`, fontSize: it.font_size,
          fontWeight: it.bold ? 800 : 400, fontStyle: it.italic ? 'italic' : 'normal',
          color: it.color, textAlign: it.align as any, whiteSpace: 'pre-wrap', lineHeight: 1.15,
          background: it.text_bg && it.text_bg_opacity > 0 ? hexA(it.text_bg_color!, it.text_bg_opacity) : undefined,
          borderRadius: 12, padding: it.text_bg && it.text_bg_opacity > 0 ? 16 : 0,
          textShadow: it.shadow ? '0 4px 14px rgba(0,0,0,.55)' : 'none',
          WebkitTextStroke: it.outline ? `1.5px ${it.outline_color}` : undefined,
          ...(it.gradient ? {
            background: `linear-gradient(90deg,${it.color},${it.gradient_color})`,
            WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'
          } : {})
        }}>{renderHl(it.text || '', it.highlight_color || '#22C55E')}</div>
      )}
      {it.kind === 'image' && it.src && (
        <img src={it.src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: it.fit, borderRadius: it.radius }} />
      )}
      {it.kind === 'shape' && (
        <div style={{
          width: '100%', height: '100%', background: it.fill,
          borderRadius: it.shape === 'circle' ? '50%' : it.radius,
          border: it.border_w ? `${it.border_w}px solid ${it.border_color}` : undefined
        }} />
      )}
    </div>
  );
}

function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }
function hexA(hex: string, op: number) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16) || 0, g = parseInt(h.slice(2, 4), 16) || 0, b = parseInt(h.slice(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${op / 100})`;
}
function renderHl(text: string, color: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) {
      return <span key={i} className="xt-hl" style={{ background: color, color: '#0B1F16' }}>{p.slice(2, -2)}</span>;
    }
    return <span key={i}>{p}</span>;
  });
}
