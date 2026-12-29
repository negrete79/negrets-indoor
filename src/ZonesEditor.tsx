import { useState } from 'react';
import { SceneConfig, Zone, SceneType, FONTS } from '../lib/types';
import { uid } from '../lib/utils';
import { Field, UploadField } from './ui';
import { Scene } from '../lib/types';
import { isImageFile } from '../lib/supabase';

const LAYOUTS: { id: string; label: string; zones: Array<{ x: number; y: number; w: number; h: number; type: Zone['type'] }> }[] = [
  {
    id: 'video-weather', label: 'Vídeo + clima',
    zones: [{ x: 0, y: 0, w: 100, h: 72, type: 'youtube' }, { x: 0, y: 72, w: 100, h: 28, type: 'weather' }]
  },
  {
    id: 'banner-ticker', label: 'Banner + letreiro',
    zones: [{ x: 0, y: 0, w: 100, h: 82, type: 'banner' }, { x: 0, y: 82, w: 100, h: 18, type: 'ticker' }]
  },
  {
    id: 'img-rss-clock', label: 'Imagem + RSS + relógio',
    zones: [{ x: 0, y: 0, w: 55, h: 100, type: 'image' }, { x: 55, y: 0, w: 45, h: 62, type: 'rss' }, { x: 55, y: 62, w: 45, h: 38, type: 'clock' }]
  },
  {
    id: 'two-v', label: 'Duas colunas',
    zones: [{ x: 0, y: 0, w: 50, h: 100, type: 'image' }, { x: 50, y: 0, w: 50, h: 100, type: 'rss' }]
  },
  {
    id: 'two-h', label: 'Duas faixas',
    zones: [{ x: 0, y: 0, w: 100, h: 60, type: 'video' }, { x: 0, y: 60, w: 100, h: 40, type: 'image' }]
  },
  {
    id: 'quad', label: 'Quadrantes',
    zones: [
      { x: 0, y: 0, w: 50, h: 50, type: 'image' }, { x: 50, y: 0, w: 50, h: 50, type: 'weather' },
      { x: 0, y: 50, w: 50, h: 50, type: 'rss' }, { x: 50, y: 50, w: 50, h: 50, type: 'text' }
    ]
  }
];

const ZONE_TYPES: Array<{ v: Zone['type']; label: string }> = [
  { v: 'scene', label: 'Cena da playlist' }, { v: 'youtube', label: 'YouTube' }, { v: 'video', label: 'Vídeo MP4' },
  { v: 'image', label: 'Imagem' }, { v: 'text', label: 'Texto' }, { v: 'weather', label: 'Clima' },
  { v: 'rss', label: 'RSS' }, { v: 'clock', label: 'Relógio' }, { v: 'banner', label: 'Banner' }, { v: 'ticker', label: 'Letreiro' }
];

export default function ZonesEditor({ cfg, patch, playlistId, scenes }: {
  cfg: SceneConfig; patch: (p: Partial<SceneConfig>) => void; playlistId: string; scenes: Scene[];
}) {
  const [sel, setSel] = useState(0);
  const zones: Zone[] = cfg.zones || [];
  const selZone = zones[sel];

  function applyLayout(l: typeof LAYOUTS[number]) {
    const z: Zone[] = l.zones.map((r) => ({ id: uid(), x: r.x, y: r.y, w: r.w, h: r.h, type: r.type, config: { bg: '#000000' } }));
    patch({ zones: z, layout_label: l.label });
    setSel(0);
  }

  function upd(i: number, p: Partial<Zone>) {
    const next = zones.map((z, idx) => (idx === i ? { ...z, ...p } : z));
    patch({ zones: next });
  }

  function updCfg(i: number, p: Partial<SceneConfig>) {
    const next = zones.map((z, idx) => (idx === i ? { ...z, config: { ...(z.config || {}), ...p } } : z));
    patch({ zones: next });
  }

  const usableScenes = scenes.filter((s) => s.type !== 'zones');

  return (
    <>
      <div className="row" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <span className="muted">Modelos:</span>
        {LAYOUTS.map((l) => (
          <button key={l.id} className="btn ghost small" onClick={() => applyLayout(l)}>{l.label}</button>
        ))}
      </div>

      {zones.length === 0 && <div className="empty">Escolha um modelo acima para dividir a tela em zonas.</div>}

      {zones.length > 0 && (
        <div className="editor-split">
          <div>
            <div className="card" style={{ aspectRatio: '16/9', position: 'relative', padding: 0, overflow: 'hidden', background: '#111827' }}>
              {zones.map((z, i) => (
                <div key={z.id} onClick={() => setSel(i)} style={{
                  position: 'absolute', left: `${z.x}%`, top: `${z.y}%`, width: `${z.w}%`, height: `${z.h}%`,
                  border: i === sel ? '2px solid var(--green)' : '1px dashed #4B5563',
                  background: i === sel ? 'rgba(34,197,94,.12)' : 'rgba(255,255,255,.04)',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#9CA3AF', fontSize: 13, fontWeight: 600, textAlign: 'center', padding: 6
                }}>
                  {ZONE_TYPES.find((t) => t.v === z.type)?.label || z.type}
                </div>
              ))}
            </div>
            <div className="hint" style={{ marginTop: 8 }}>Clique numa zona para configurar o conteúdo dela.</div>
          </div>

          {selZone && (
            <div className="card">
              <div className="card-title">Zona {sel + 1}</div>
              <Field label="Conteúdo">
                <select className="select" value={selZone.type} onChange={(e) => upd(sel, { type: e.target.value as Zone['type'] })}>
                  {ZONE_TYPES.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
                </select>
              </Field>

              {selZone.type === 'scene' && (
                <Field label="Cena da playlist" hint="Usa uma cena já criada nesta playlist (ex.: um banner pronto)">
                  <select className="select" value={selZone.scene_id || ''} onChange={(e) => upd(sel, { scene_id: e.target.value || undefined })}>
                    <option value="">Escolher cena...</option>
                    {usableScenes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>
              )}

              {(selZone.type === 'youtube') && (
                <Field label="Link do YouTube">
                  <input className="input" value={selZone.config?.url || ''} onChange={(e) => updCfg(sel, { url: e.target.value, video_id: (e.target.value.match(/(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{11})/))?.[1] })} placeholder="https://youtube.com/watch?v=..." />
                </Field>
              )}
              {(selZone.type === 'video') && (
                <Field label="Vídeo MP4">
                  <UploadField accept="video/mp4" label="MP4" value={selZone.config?.video_url || ''} onUploaded={(url) => updCfg(sel, { video_url: url, video_duration: undefined })} />
                </Field>
              )}
              {(selZone.type === 'image') && (
                <>
                  <Field label="Imagem">
                    <UploadField accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/bmp" label="PNG, JPG, WEBP, GIF, SVG, BMP" value={selZone.config?.image_url || ''} validate={(f) => isImageFile(f.name) ? null : 'Formato não suportado'} onUploaded={(url) => updCfg(sel, { image_url: url })} />
                  </Field>
                  <Field label="Preenchimento">
                    <div className="seg">
                      {[['cover', 'Preencher'], ['contain', 'Caber'], ['fill', 'Esticar']].map(([v, l]) => (
                        <button key={v} className={(selZone.config?.fit || 'cover') === v ? 'on' : ''} onClick={() => updCfg(sel, { fit: v as any })}>{l}</button>
                      ))}
                    </div>
                  </Field>
                </>
              )}
              {(selZone.type === 'text') && (
                <>
                  <Field label="Texto">
                    <textarea className="textarea" rows={2} value={selZone.config?.text || ''} onChange={(e) => updCfg(sel, { text: e.target.value })} />
                  </Field>
                  <div className="row" style={{ marginBottom: 10 }}>
                    <input className="color-in" type="color" value={selZone.config?.font_color || '#FFFFFF'} onChange={(e) => updCfg(sel, { font_color: e.target.value })} title="Cor da letra" />
                    <select className="select" style={{ width: 130 }} value={selZone.config?.font_family || 'Inter'} onChange={(e) => updCfg(sel, { font_family: e.target.value })}>
                      {FONTS.map((f) => <option key={f}>{f}</option>)}
                    </select>
                    <input className="input" style={{ width: 70 }} type="number" min={10} max={300} value={selZone.config?.font_size || 48} onChange={(e) => updCfg(sel, { font_size: Number(e.target.value) || 48 })} />
                  </div>
                </>
              )}
              {(selZone.type === 'weather') && (
                <>
                  <Field label="Localização">
                    <div className="seg">
                      <button className={(selZone.config?.weather_mode || 'ip') === 'gps' ? 'on' : ''} onClick={() => updCfg(sel, { weather_mode: 'gps' })}>GPS</button>
                      <button className={(selZone.config?.weather_mode || 'ip') === 'ip' ? 'on' : ''} onClick={() => updCfg(sel, { weather_mode: 'ip' })}>IP</button>
                      <button className={(selZone.config?.weather_mode || 'ip') === 'city' ? 'on' : ''} onClick={() => updCfg(sel, { weather_mode: 'city' })}>Cidade</button>
                    </div>
                  </Field>
                  {(selZone.config?.weather_mode || 'ip') === 'city' && (
                    <Field label="Cidade">
                      <input className="input" value={selZone.config?.weather_city || ''} onChange={(e) => updCfg(sel, { weather_city: e.target.value })} placeholder="São Paulo, SP" />
                    </Field>
                  )}
                </>
              )}
              {(selZone.type === 'rss') && (
                <Field label="Link do RSS">
                  <input className="input" value={selZone.config?.rss_url || ''} onChange={(e) => updCfg(sel, { rss_url: e.target.value })} placeholder="https://site.com/rss" />
                </Field>
              )}
              {(selZone.type === 'banner') && (
                <Field label="Banner da zona" hint="Use o conteúdo 'Cena da playlist' para reutilizar um banner criado, ou monte um texto grande abaixo">
                  <input className="input" value={selZone.config?.text || ''} onChange={(e) => updCfg(sel, { text: e.target.value, font_size: selZone.config?.font_size || 64, font_color: selZone.config?.font_color || '#FFFFFF' })} placeholder="Texto grande da zona" />
                </Field>
              )}
              {(selZone.type === 'ticker') && (
                <>
                  <Field label="Texto do letreiro">
                    <input className="input" value={selZone.config?.text || ''} onChange={(e) => updCfg(sel, { text: e.target.value })} />
                  </Field>
                  <Field label="Velocidade (px/s)">
                    <input className="input" type="number" min={20} max={400} value={selZone.config?.rss_rotate ?? 80} onChange={(e) => updCfg(sel, { rss_rotate: Number(e.target.value) || 80 })} />
                  </Field>
                </>
              )}
              {(selZone.type === 'clock') && <div className="hint">Mostra relógio grande com data por cima do fundo.</div>}

              <Field label="Fundo da zona">
                <input className="input" type="color" value={selZone.config?.bg || '#000000'} onChange={(e) => updCfg(sel, { bg: e.target.value })} style={{ width: 60, padding: 2 }} />
              </Field>

              <div style={{ borderTop: '1px solid var(--line)', margin: '10px 0' }} />
              {(['x', 'y', 'w', 'h'] as const).map((k) => (
                <div className="range-row" key={k} style={{ marginBottom: 6 }}>
                  <span className="hint" style={{ width: 24 }}>{k.toUpperCase()}</span>
                  <input type="range" min={k === 'x' || k === 'y' ? 0 : 5} max={k === 'x' || k === 'y' ? 95 : 100} value={selZone[k]} onChange={(e) => upd(sel, { [k]: Number(e.target.value) } as Partial<Zone>)} />
                  <span className="range-val">{selZone[k]}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
