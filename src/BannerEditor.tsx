import { useEffect, useRef, useState } from 'react';
import { BannerDoc, BannerItem, FONTS } from '../lib/types';
import { uid, clamp } from '../lib/utils';
import { Field, RangeRow, UploadField } from './ui';
import { isImageFile } from '../lib/supabase';

export function baseDoc(w = 1920, h = 1080): BannerDoc {
  return { w, h, bg_type: 'gradient', bg_color: '#111827', bg_gradient: 'linear-gradient(135deg,#0F172A,#064E3B)', bg_image: '', items: [] };
}

function item(kind: BannerItem['kind'], over: Partial<BannerItem> = {}): BannerItem {
  return {
    id: uid(), kind, x: 60, y: 60, w: 500, h: 120, rotate: 0, opacity: 100,
    text: 'Texto do banner', font_family: 'Inter', font_size: 64, bold: true, italic: false,
    color: '#FFFFFF', highlight_color: '#22C55E', shadow: true, outline: false, outline_color: '#000000',
    text_bg: false, text_bg_color: '#111827', text_bg_opacity: 0, gradient: false, gradient_color: '#22C55E', align: 'left',
    src: '', fit: 'cover', radius: 0,
    shape: 'rect', fill: '#22C55E', border_w: 0, border_color: '#FFFFFF',
    anim_in: 'up', anim_loop: 'none', anim_speed: 0.6, anim_delay: 0, ...over
  };
}

function tplPromo(): BannerDoc {
  const d = baseDoc();
  d.items = [
    item('shape', { x: 100, y: 90, w: 420, h: 110, shape: 'rect', fill: '#22C55E', radius: 999, text: '', anim_in: 'left', anim_speed: 0.5 }),
    item('text', { x: 130, y: 105, w: 380, h: 80, text: 'PROMOÇÃO', font_family: 'Anton', font_size: 52, color: '#0B1F16', text_bg: false, shadow: false, anim_delay: 0.1 }),
    item('text', { x: 100, y: 230, w: 1000, h: 110, text: 'Leve 2 e pague 1', font_family: 'Montserrat', font_size: 72, color: '#FFFFFF', anim_delay: 0.2 }),
    item('text', { x: 100, y: 360, w: 900, h: 160, text: 'R$ 24,90', font_family: 'Bebas Neue', font_size: 130, color: '#22C55E', shadow: true, anim_in: 'zoom', anim_delay: 0.35 }),
    item('text', { x: 100, y: 560, w: 800, h: 70, text: 'Só até domingo', font_family: 'Inter', font_size: 44, color: '#D1D5DB', anim_delay: 0.5 })
  ];
  return d;
}

function tplPreco(): BannerDoc {
  const d = baseDoc(1080, 1080);
  d.items = [
    item('shape', { x: 200, y: 160, w: 680, h: 700, shape: 'circle', fill: '#064E3B', border_w: 6, border_color: '#22C55E', text: '', anim_in: 'zoom' }),
    item('text', { x: 260, y: 330, w: 560, h: 90, text: 'OFERTA DO DIA', font_family: 'Oswald', font_size: 54, color: '#FFFFFF', align: 'center', anim_delay: 0.2 }),
    item('text', { x: 260, y: 430, w: 560, h: 150, text: 'R$ 9,90', font_family: 'Anton', font_size: 110, color: '#22C55E', align: 'center', anim_delay: 0.4, anim_loop: 'pulse' }),
    item('text', { x: 260, y: 600, w: 560, h: 70, text: 'unidade', font_family: 'Inter', font_size: 40, color: '#D1D5DB', align: 'center', anim_delay: 0.6 })
  ];
  return d;
}

function tplMenu(): BannerDoc {
  const d = baseDoc(1080, 1920);
  d.bg_gradient = 'linear-gradient(180deg,#111827,#0F172A)';
  d.items = [
    item('text', { x: 80, y: 90, w: 920, h: 110, text: 'CARDÁPIO DO DIA', font_family: 'Bebas Neue', font_size: 96, color: '#FFFFFF', anim_in: 'down' }),
    item('shape', { x: 80, y: 210, w: 920, h: 4, fill: '#22C55E', text: '' }),
    item('text', { x: 80, y: 260, w: 920, h: 80, text: 'Pão na chapa ........ R$ 6,00', font_family: 'Inter', font_size: 48, color: '#E5E7EB', anim_in: 'left', anim_delay: 0.2 }),
    item('text', { x: 80, y: 370, w: 920, h: 80, text: 'Café coado .......... R$ 5,00', font_family: 'Inter', font_size: 48, color: '#E5E7EB', anim_in: 'left', anim_delay: 0.35 }),
    item('text', { x: 80, y: 480, w: 920, h: 80, text: 'Misto quente ........ R$ 12,00', font_family: 'Inter', font_size: 48, color: '#E5E7EB', anim_in: 'left', anim_delay: 0.5 }),
    item('text', { x: 80, y: 590, w: 920, h: 80, text: 'Suco natural ........ R$ 9,00', font_family: 'Inter', font_size: 48, color: '#E5E7EB', anim_in: 'left', anim_delay: 0.65 }),
    item('shape', { x: 80, y: 1560, w: 920, h: 130, shape: 'rect', fill: '#22C55E', radius: 20, text: '', anim_in: 'up', anim_delay: 0.8 }),
    item('text', { x: 80, y: 1590, w: 920, h: 70, text: 'Combo completo R$ 19,90', font_family: 'Montserrat', font_size: 44, color: '#0B1F16', align: 'center', anim_delay: 0.9 })
  ];
  return d;
}

function tplAviso(): BannerDoc {
  const d = baseDoc();
  d.bg_type = 'color';
  d.bg_color = '#FBBF24';
  d.items = [
    item('text', { x: 120, y: 300, w: 1680, h: 140, text: 'ATENÇÃO', font_family: 'Anton', font_size: 120, color: '#111827', align: 'center', shadow: false, anim_in: 'zoom', anim_loop: 'pulse' }),
    item('text', { x: 200, y: 500, w: 1520, h: 120, text: 'Fechamos às **18h** de hoje', font_family: 'Montserrat', font_size: 72, color: '#111827', align: 'center', shadow: false, anim_delay: 0.3 }),
    item('text', { x: 300, y: 680, w: 1320, h: 80, text: 'Agradecemos a compreensão', font_family: 'Inter', font_size: 44, color: '#374151', align: 'center', shadow: false, anim_delay: 0.5 })
  ];
  return d;
}

export default function BannerEditor({ doc, onChange }: { doc?: BannerDoc; onChange: (d: BannerDoc) => void }) {
  const [d, setD] = useState<BannerDoc>(() => doc ? JSON.parse(JSON.stringify(doc)) : tplPromo());
  const [selId, setSelId] = useState<string | null>(null);
  const [scale, setScale] = useState(0.5);
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);
  // auto-ajuste: a previa sempre cabe na largura disponivel (inclusive celular)
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [frameW, setFrameW] = useState(0);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFrameW(el.clientWidth));
    ro.observe(el);
    setFrameW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (frameW > 0) setScale(clamp((frameW - 8) / d.w, 0.08, 1));
  }, [frameW, d.w, d.h]);
  const fitScale = frameW > 0 ? clamp((frameW - 8) / d.w, 0.08, 1) : 0.5;
  const shown = frameW > 0 ? Math.min(scale, fitScale) : scale;

  function commit(next: BannerDoc) { setD(next); onChange(next); }
  const patch = (p: Partial<BannerDoc>) => commit({ ...d, ...p });

  const sel = d.items.find((i) => i.id === selId) || null;

  function upd(id: string, p: Partial<BannerItem>) {
    commit({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  }

  function addItem(kind: BannerItem['kind']) {
    const it = kind === 'text' ? item('text') : kind === 'image' ? item('image', { text: '', src: '', w: 500, h: 400 }) : item('shape', { text: '' });
    commit({ ...d, items: [...d.items, it] });
    setSelId(it.id);
  }

  function delSel() {
    if (!sel) return;
    commit({ ...d, items: d.items.filter((i) => i.id !== sel.id) });
    setSelId(null);
  }

  function dupSel() {
    if (!sel) return;
    const copy = { ...sel, id: uid(), x: sel.x + 40, y: sel.y + 40 };
    commit({ ...d, items: [...d.items, copy] });
    setSelId(copy.id);
  }

  function moveLayer(dir: -1 | 1) {
    if (!sel) return;
    const idx = d.items.findIndex((i) => i.id === sel.id);
    const j = idx + dir;
    if (j < 0 || j >= d.items.length) return;
    const items = [...d.items];
    [items[idx], items[j]] = [items[j], items[idx]];
    commit({ ...d, items });
  }

  function onPointerDown(e: React.PointerEvent, it: BannerItem) {
    e.stopPropagation();
    setSelId(it.id);
    const rect = (e.currentTarget as HTMLElement).parentElement!.getBoundingClientRect();
    dragRef.current = { id: it.id, dx: (e.clientX - rect.left) / shown - it.x, dy: (e.clientY - rect.top) / shown - it.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!dragRef.current) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = clamp((e.clientX - rect.left) / shown - dragRef.current.dx, -d.w, d.w);
    const y = clamp((e.clientY - rect.top) / shown - dragRef.current.dy, -d.h, d.h);
    upd(dragRef.current.id, { x: Math.round(x), y: Math.round(y) });
  }
  function onPointerUp() { dragRef.current = null; }

  const bgCss = d.bg_type === 'color' ? d.bg_color : d.bg_type === 'gradient' ? d.bg_gradient : `url(${d.bg_image}) center/cover`;

  return (
    <div className="editor-split">
      <div>
        <div className="row" style={{ marginBottom: 10 }}>
          <span className="muted">Modelos:</span>
          <button className="btn ghost small" onClick={() => { commit(tplPromo()); setSelId(null); }}>Promoção</button>
          <button className="btn ghost small" onClick={() => { commit(tplPreco()); setSelId(null); }}>Preço</button>
          <button className="btn ghost small" onClick={() => { commit(tplMenu()); setSelId(null); }}>Cardápio</button>
          <button className="btn ghost small" onClick={() => { commit(tplAviso()); setSelId(null); }}>Aviso</button>
        </div>
        <div className="row" style={{ marginBottom: 10 }}>
          <span className="muted">Formato:</span>
          <div className="seg">
            <button className={d.w === 1920 && d.h === 1080 ? 'on' : ''} onClick={() => patch({ w: 1920, h: 1080 })}>1920x1080</button>
            <button className={d.w === 1080 && d.h === 1920 ? 'on' : ''} onClick={() => patch({ w: 1080, h: 1920 })}>1080x1920</button>
            <button className={d.w === 1080 && d.h === 1080 ? 'on' : ''} onClick={() => patch({ w: 1080, h: 1080 })}>1080x1080</button>
          </div>
        </div>
        <div ref={wrapRef} style={{ width: '100%' }}>
          <div className="canvas-frame" style={{ width: Math.round(d.w * shown), height: Math.round(d.h * shown), margin: '0 auto' }}>
            <div className="canvas-inner"
              style={{ width: d.w, height: d.h, transform: `scale(${shown})`, background: bgCss }}
            onPointerMove={onPointerMove} onPointerUp={onPointerUp}
            onPointerDown={(e) => { e.stopPropagation(); setSelId(null); }}>
            {d.items.map((it) => (
              <div key={it.id} className={'canvas-item' + (it.id === selId ? ' selected' : '')}
                style={{
                  left: it.x, top: it.y, width: it.w, height: it.h, transform: `rotate(${it.rotate}deg)`,
                  opacity: it.opacity / 100,
                  animation: it.anim_loop && it.anim_loop !== 'none'
                    ? `loop${cap(it.anim_loop)} var(--lp-dur,${it.anim_speed || 2}s) ease-in-out infinite`
                    : it.anim_in && it.anim_in !== 'none'
                      ? `in${cap(it.anim_in)} ${(it.anim_speed || 0.6)}s ${(it.anim_delay || 0)}s cubic-bezier(.22,1,.36,1) both`
                      : undefined
                }}
                onPointerDown={(e) => onPointerDown(e, it)}>
                {it.kind === 'text' && (
                  <div style={{
                    width: '100%', height: '100%', display: 'flex', alignItems: 'center',
                    justifyContent: it.align === 'left' ? 'flex-start' : it.align === 'right' ? 'flex-end' : 'center',
                    fontFamily: `'${it.font_family}', sans-serif`, fontSize: it.font_size, fontWeight: it.bold ? 800 : 400,
                    fontStyle: it.italic ? 'italic' : 'normal', color: it.color, textAlign: it.align as any,
                    whiteSpace: 'pre-wrap', lineHeight: 1.15,
                    background: it.text_bg && it.text_bg_opacity > 0 ? hexA(it.text_bg_color!, it.text_bg_opacity) : undefined,
                    borderRadius: 12, padding: it.text_bg && it.text_bg_opacity > 0 ? 16 : 0,
                    textShadow: it.shadow ? '0 4px 14px rgba(0,0,0,.55)' : 'none',
                    WebkitTextStroke: it.outline ? `1.5px ${it.outline_color}` : undefined,
                    ...(it.gradient ? {
                      background: `linear-gradient(90deg,${it.color},${it.gradient_color})`,
                      WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent'
                    } : {})
                  }}>{renderHl(it.text || '', it.highlight_color || '#22C55E', it.gradient)}</div>
                )}
                {it.kind === 'image' && (it.src
                  ? <img src={it.src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: it.fit, borderRadius: it.radius }} />
                  : <div className="zl-empty" style={{ position: 'static', height: '100%', borderRadius: 8 }}>Imagem</div>)}
                {it.kind === 'shape' && (
                  <div style={{
                    width: '100%', height: '100%', background: it.fill,
                    borderRadius: it.shape === 'circle' ? '50%' : it.radius,
                    border: it.border_w ? `${it.border_w}px solid ${it.border_color}` : undefined
                  }} />
                )}
              </div>
            ))}
            </div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 10, justifyContent: 'center' }}>
          <span className="muted">Zoom</span>
          <input type="range" min={0.08} max={Math.max(0.08, fitScale)} step={0.01} value={shown} onChange={(e) => setScale(Number(e.target.value))} style={{ width: 140, maxWidth: '40vw' }} />
          <span className="range-val">{Math.round(shown * 100)}%</span>
          <button className="btn ghost small" onClick={dupSel} disabled={!sel}>Duplicar</button>
          <button className="btn ghost small" onClick={() => moveLayer(1)} disabled={!sel}>Trazer à frente</button>
          <button className="btn ghost small" onClick={() => moveLayer(-1)} disabled={!sel}>Enviar atrás</button>
          <button className="btn danger small" onClick={delSel} disabled={!sel}>Excluir</button>
        </div>
      </div>

      <div>
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="card-title">Adicionar</div>
          <div className="row">
            <button className="btn small" onClick={() => addItem('text')}>Texto</button>
            <button className="btn ghost small" onClick={() => addItem('image')}>Imagem / logo</button>
            <button className="btn ghost small" onClick={() => addItem('shape')}>Forma</button>
          </div>
          <div style={{ borderTop: '1px solid var(--line)', margin: '12px 0' }} />
          <div className="card-title" style={{ fontSize: 13 }}>Fundo</div>
          <div className="row" style={{ marginBottom: 8 }}>
            <div className="seg">
              <button className={d.bg_type === 'color' ? 'on' : ''} onClick={() => patch({ bg_type: 'color' })}>Cor</button>
              <button className={d.bg_type === 'gradient' ? 'on' : ''} onClick={() => patch({ bg_type: 'gradient' })}>Degradê</button>
              <button className={d.bg_type === 'image' ? 'on' : ''} onClick={() => patch({ bg_type: 'image' })}>Imagem</button>
            </div>
          </div>
          {d.bg_type === 'color' && <input className="color-in" type="color" value={d.bg_color} onChange={(e) => patch({ bg_color: e.target.value })} />}
          {d.bg_type === 'gradient' && (
            <div className="row">
              <input className="input" value={d.bg_gradient} onChange={(e) => patch({ bg_gradient: e.target.value })} />
              <input className="color-in" type="color" value="#22C55E" onChange={(e) => patch({ bg_gradient: `linear-gradient(135deg, ${d.bg_color}, ${e.target.value})` })} />
              <input className="color-in" type="color" value={d.bg_color.startsWith('#') ? d.bg_color : '#111827'} onChange={(e) => patch({ bg_color: e.target.value, bg_gradient: `linear-gradient(135deg, ${e.target.value}, #064E3B)` })} />
            </div>
          )}
          {d.bg_type === 'image' && (
            <UploadField accept="image/*" label="Imagem de fundo" value={d.bg_image} validate={(f) => isImageFile(f.name) ? null : 'Formato não suportado'} onUploaded={(url) => patch({ bg_image: url })} />
          )}
        </div>

        {sel && (
          <div className="card">
            <div className="card-title">{sel.kind === 'text' ? 'Texto selecionado' : sel.kind === 'image' ? 'Imagem selecionada' : 'Forma selecionada'}</div>
            {sel.kind === 'text' && (
              <>
                <Field label="Texto" hint="Use **texto** para a cor de destaque">
                  <textarea className="textarea" rows={2} value={sel.text || ''} onChange={(e) => upd(sel.id, { text: e.target.value })} />
                </Field>
                <div className="row" style={{ marginBottom: 8 }}>
                  <select className="select" style={{ width: 150 }} value={sel.font_family} onChange={(e) => upd(sel.id, { font_family: e.target.value })}>
                    {FONTS.map((ft) => <option key={ft}>{ft}</option>)}
                  </select>
                  <input className="input" style={{ width: 80 }} type="number" min={8} max={400} value={sel.font_size} onChange={(e) => upd(sel.id, { font_size: Number(e.target.value) || 40 })} />
                  <input className="color-in" type="color" value={sel.color} onChange={(e) => upd(sel.id, { color: e.target.value })} />
                  <input className="color-in" type="color" value={sel.highlight_color} onChange={(e) => upd(sel.id, { highlight_color: e.target.value })} />
                </div>
                <div className="row" style={{ marginBottom: 8 }}>
                  <span className="hint">N</span><ToggleMini on={sel.bold} onChange={(v) => upd(sel.id, { bold: v })} />
                  <span className="hint">I</span><ToggleMini on={sel.italic} onChange={(v) => upd(sel.id, { italic: v })} />
                  <span className="hint">Sombra</span><ToggleMini on={sel.shadow} onChange={(v) => upd(sel.id, { shadow: v })} />
                  <span className="hint">Contorno</span><ToggleMini on={sel.outline} onChange={(v) => upd(sel.id, { outline: v })} />
                  <span className="hint">Degradê</span><ToggleMini on={sel.gradient} onChange={(v) => upd(sel.id, { gradient: v })} />
                  <span className="hint">Fundo</span><ToggleMini on={sel.text_bg} onChange={(v) => upd(sel.id, { text_bg: v })} />
                </div>
                <div className="row" style={{ marginBottom: 8 }}>
                  <input className="color-in" type="color" value={sel.outline_color} onChange={(e) => upd(sel.id, { outline_color: e.target.value })} title="Cor do contorno/degradê" />
                  <input className="color-in" type="color" value={sel.text_bg_color} onChange={(e) => upd(sel.id, { text_bg_color: e.target.value })} title="Cor do fundo do texto" />
                  <div className="seg">
                    {(['left', 'center', 'right'] as const).map((a) => (
                      <button key={a} className={sel.align === a ? 'on' : ''} onClick={() => upd(sel.id, { align: a })}>{a === 'left' ? 'Esq' : a === 'center' ? 'Meio' : 'Dir'}</button>
                    ))}
                  </div>
                </div>
                <RangeRow label="Fundo opac." value={sel.text_bg_opacity} min={0} max={100} unit="%" onChange={(v) => upd(sel.id, { text_bg_opacity: v })} />
              </>
            )}
            {sel.kind === 'image' && (
              <UploadField accept="image/*" label="PNG, JPG, WEBP, SVG, GIF" value={sel.src || ''} validate={(f) => isImageFile(f.name) ? null : 'Formato não suportado'} onUploaded={(url) => upd(sel.id, { src: url })} />
            )}
            {sel.kind === 'image' && (
              <div className="row" style={{ marginTop: 8 }}>
                <div className="seg">
                  {[['cover', 'Preencher'], ['contain', 'Caber'], ['fill', 'Esticar']].map(([v, l]) => (
                    <button key={v} className={(sel.fit || 'cover') === v ? 'on' : ''} onClick={() => upd(sel.id, { fit: v as any })}>{l}</button>
                  ))}
                </div>
              </div>
            )}
            {sel.kind === 'shape' && (
              <div className="row" style={{ marginBottom: 8 }}>
                <div className="seg">
                  <button className={sel.shape === 'rect' ? 'on' : ''} onClick={() => upd(sel.id, { shape: 'rect' })}>Retângulo</button>
                  <button className={sel.shape === 'circle' ? 'on' : ''} onClick={() => upd(sel.id, { shape: 'circle' })}>Círculo</button>
                </div>
                <input className="color-in" type="color" value={sel.fill} onChange={(e) => upd(sel.id, { fill: e.target.value })} />
                <input className="color-in" type="color" value={sel.border_color} onChange={(e) => upd(sel.id, { border_color: e.target.value })} />
              </div>
            )}
            {(sel.kind === 'shape' || sel.kind === 'image') && (
              <RangeRow label="Cantos" value={sel.radius} min={0} max={300} unit="px" onChange={(v) => upd(sel.id, { radius: v })} />
            )}
            {sel.kind === 'shape' && <RangeRow label="Borda" value={sel.border_w} min={0} max={30} unit="px" onChange={(v) => upd(sel.id, { border_w: v })} />}

            <div style={{ borderTop: '1px solid var(--line)', margin: '10px 0' }} />
            <RangeRow label="Largura" value={sel.w} min={40} max={d.w} unit="px" onChange={(v) => upd(sel.id, { w: v })} />
            <RangeRow label="Altura" value={sel.h} min={30} max={d.h} unit="px" onChange={(v) => upd(sel.id, { h: v })} />
            <RangeRow label="Rotação" value={sel.rotate} min={-180} max={180} unit="°" onChange={(v) => upd(sel.id, { rotate: v })} />
            <RangeRow label="Opacidade" value={sel.opacity} min={10} max={100} unit="%" onChange={(v) => upd(sel.id, { opacity: v })} />
            <div style={{ borderTop: '1px solid var(--line)', margin: '10px 0' }} />
            <div className="row" style={{ marginBottom: 8 }}>
              <span className="hint">Animação</span>
              <select className="select" style={{ width: 100 }} value={sel.anim_in} onChange={(e) => upd(sel.id, { anim_in: e.target.value })}>
                {['none', 'fade', 'up', 'down', 'left', 'right', 'zoom'].map((a) => <option key={a}>{a}</option>)}
              </select>
              <select className="select" style={{ width: 100 }} value={sel.anim_loop} onChange={(e) => upd(sel.id, { anim_loop: e.target.value })}>
                {['none', 'pulse', 'float', 'shake', 'blink'].map((a) => <option key={a}>{a}</option>)}
              </select>
            </div>
            <RangeRow label="Velocidade" value={sel.anim_speed} min={0.2} max={5} step={0.1} unit="s" onChange={(v) => upd(sel.id, { anim_speed: v })} />
            <RangeRow label="Atraso" value={sel.anim_delay} min={0} max={6} step={0.1} unit="s" onChange={(v) => upd(sel.id, { anim_delay: v })} />
          </div>
        )}
        {!sel && <div className="empty">Clique em um elemento do banner para editar.</div>}

        <div className="card" style={{ marginTop: 12 }}>
          <div className="card-title">Camadas (da frente para trás)</div>
          <div className="layers-list">
            {[...d.items].reverse().map((it) => (
              <button key={it.id} className={'layer-row' + (it.id === selId ? ' on' : '')} style={{ textAlign: 'left' }} onClick={() => setSelId(it.id)}>
                {it.kind === 'text' ? `T  ${(it.text || '').slice(0, 18)}` : it.kind === 'image' ? 'Imagem' : 'Forma'}
              </button>
            ))}
            {d.items.length === 0 && <div className="hint">Sem elementos ainda.</div>}
          </div>
        </div>
      </div>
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
function renderHl(text: string, color: string, gradient?: boolean) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) {
      const inner = p.slice(2, -2);
      return <span key={i} className="xt-hl" style={gradient ? { color: `#${color.replace('#', '')}` } : { background: color, color: '#0B1F16' }}>{inner}</span>;
    }
    return <span key={i}>{p}</span>;
  });
}
function ToggleMini({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" className={'toggle' + (on ? ' on' : '')} onClick={() => onChange(!on)} />;
}
