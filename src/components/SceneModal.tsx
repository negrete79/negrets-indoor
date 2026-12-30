import { useEffect, useState } from 'react';
import { Scene, SceneType, SceneConfig, newSceneConfig, FONTS, ANIMS_IN, ANIMS_OUT, ANIMS_LOOP, TRANSITIONS, DEFAULT_FILTERS, Orientation } from '../lib/types';
import { ytId, ytMeta, ytDuration } from '../lib/youtube';
import { readMediaDuration } from '../lib/supabase';
import { fetchWeather } from '../lib/weather';
import { testRss, RssFeedTest } from '../lib/rss';
import { Modal, Field, Toggle, RangeRow, UploadField } from './ui';
import { isImageFile } from '../lib/supabase';
import { uid } from '../lib/utils';
import BannerEditor from './BannerEditor';
import ZonesEditor from './ZonesEditor';

const TYPES: { t: SceneType; label: string; desc: string }[] = [
  { t: 'youtube', label: 'YouTube', desc: 'Duração automática' },
  { t: 'video', label: 'Vídeo MP4', desc: 'Duração automática' },
  { t: 'image', label: 'Imagem', desc: 'PNG, JPG, WEBP, GIF, SVG, BMP' },
  { t: 'text', label: 'Texto / aviso', desc: 'Mensagem na tela' },
  { t: 'weather', label: 'Clima', desc: 'GPS, IP ou cidade' },
  { t: 'rss', label: 'Notícias RSS', desc: 'Manchetes e fotos' },
  { t: 'site', label: 'Site / Link', desc: 'Página em tela cheia' },
  { t: 'banner', label: 'Banner', desc: 'Editor arrastar e soltar' },
  { t: 'zones', label: 'Zonas', desc: 'Divisão de tela' }
];

export default function SceneModal({ playlistId, initial, scenes, onClose, onSave }: {
  playlistId: string;
  initial: Partial<Scene> | null;
  scenes: Scene[];
  onClose: () => void;
  onSave: (row: Partial<Scene>) => void;
}) {
  const isNew = !initial?.id;
  const [type, setType] = useState<SceneType | null>((initial?.type as SceneType) || null);
  const [name, setName] = useState(initial?.name || '');
  const [dur, setDur] = useState(initial?.duration_sec ?? 15);
  const [active, setActive] = useState(initial?.active ?? true);
  const [cfg, setCfg] = useState<SceneConfig>(() => {
    const base = newSceneConfig(((initial?.type as SceneType) || 'image'));
    return { ...base, ...(initial?.config || {}) };
  });
  const [err, setErr] = useState('');

  const patch = (p: Partial<SceneConfig>) => setCfg((c) => ({ ...c, ...p }));

  async function finish() {
    if (!type) { setErr('Escolha um tipo de cena.'); return; }
    const finalName = name.trim() || labelOf(type);
    if (type === 'youtube' && !cfg.video_id) { setErr('Cole o link do YouTube.'); return; }
    if (type === 'video' && !cfg.video_url) { setErr('Envie um vídeo MP4 ou cole o link.'); return; }
    if (type === 'image' && !cfg.image_url) { setErr('Envie uma imagem ou cole o link.'); return; }
    if (type === 'rss' && !cfg.rss_url) { setErr('Cole o link do RSS.'); return; }
    if (type === 'banner' && !cfg.banner) { setErr('Monte o banner antes de salvar.'); return; }
    if (type === 'zones' && (!cfg.zones || cfg.zones.length === 0)) { setErr('Escolha um modelo de zonas.'); return; }
    onSave({
      id: initial?.id,
      name: finalName,
      type,
      active,
      duration_sec: dur,
      position: initial?.position ?? scenes.length,
      config: cfg
    });
  }

  return (
    <Modal title={isNew ? 'Nova cena' : 'Editar cena'} onClose={onClose} wide footer={
      !type ? undefined : (
        <>
          <button className="btn ghost" onClick={() => (isNew ? setType(null) : onClose())}>{isNew ? 'Voltar' : 'Cancelar'}</button>
          <span className="grow" />
          <button className="btn" onClick={finish}>{isNew ? 'Adicionar cena' : 'Salvar alterações'}</button>
        </>
      )
    }>
      {!type ? (
        <div className="type-grid">
          {TYPES.map((t) => (
            <button key={t.t} className="type-opt" onClick={() => setType(t.t)}>
              <b>{t.label}</b>
              <span className="hint" style={{ textAlign: 'center' }}>{t.desc}</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          {err && <div className="err-msg" style={{ marginBottom: 14 }}>{err}</div>}
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="field grow" style={{ margin: 0 }}>
              <label>Nome da cena</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={labelOf(type)} />
            </div>
            <div className="field" style={{ width: 130, margin: 0 }}>
              <label>Tempo (seg)</label>
              <input className="input" type="number" min={0} max={3600} value={dur} onChange={(e) => setDur(Math.max(0, Number(e.target.value) || 0))} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Ativa</label>
              <Toggle on={active} onChange={setActive} />
            </div>
          </div>
          <div className="hint" style={{ marginBottom: 12 }}>Tempo 0 = tocar até o fim (YouTube e MP4). Mínimo exibido: 3 segundos.</div>

          {type === 'youtube' && <YouTubeForm cfg={cfg} patch={patch} />}
          {type === 'video' && <VideoForm cfg={cfg} patch={patch} />}
          {type === 'image' && <ImageForm cfg={cfg} patch={patch} />}
          {type === 'text' && <TextForm cfg={cfg} patch={patch} />}
          {type === 'weather' && <WeatherForm cfg={cfg} patch={patch} />}
          {type === 'rss' && <RssForm cfg={cfg} patch={patch} />}
          {type === 'site' && <SiteForm cfg={cfg} patch={patch} />}
          {type === 'banner' && <BannerEditor doc={cfg.banner} onChange={(b) => patch({ banner: b })} />}
          {type === 'zones' && <ZonesEditor cfg={cfg} patch={patch} playlistId={playlistId} scenes={scenes.filter((s) => s.id !== initial?.id)} />}

          <AnimForm cfg={cfg} patch={patch} />
        </>
      )}
    </Modal>
  );
}

function labelOf(t: SceneType): string {
  return TYPES.find((x) => x.t === t)?.label || 'Cena';
}

/* ---------------- YouTube ---------------- */

function YouTubeForm({ cfg, patch }: { cfg: SceneConfig; patch: (p: Partial<SceneConfig>) => void }) {
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<{ title: string; thumb: string; dur: number } | null>(null);
  const [lookErr, setLookErr] = useState('');

  useEffect(() => {
    const id = cfg.video_id;
    if (!id) { setInfo(null); return; }
    let alive = true;
    setLoading(true); setLookErr('');
    (async () => {
      try {
        const meta = await ytMeta(id);
        const dur = await ytDuration(id);
        if (!alive) return;
        setInfo({ title: meta.title, thumb: meta.thumbnail, dur });
        patch({ title: meta.title, thumbnail: meta.thumbnail, yt_duration: dur });
        if (!dur) setLookErr('Não foi possível obter a duração automaticamente. Verifique o link ou informe o tempo.');
      } catch (e: any) {
        if (alive) { setLookErr('Vídeo não encontrado. Confira o link.'); patch({ video_id: undefined }); }
      }
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
  }, [cfg.video_id]);

  return (
    <>
      <Field label="Link do YouTube" hint="Aceita links de vídeo, shorts e youtu.be">
        <input className="input" placeholder="https://www.youtube.com/watch?v=..." value={cfg.url || ''}
          onChange={(e) => {
            const url = e.target.value;
            const id = ytId(url);
            patch({ url, video_id: id || undefined });
          }} />
      </Field>
      {loading && <div className="row" style={{ marginBottom: 12 }}><div className="spin" /> Buscando título, miniatura e duração...</div>}
      {info && !loading && (
        <div className="row" style={{ marginBottom: 12 }}>
          {info.thumb && <img src={info.thumb} alt="" style={{ height: 80, borderRadius: 8 }} />}
          <div className="grow">
            <b style={{ fontSize: 14 }}>{info.title}</b>
            <div className="muted">Duração automática: {Math.floor(info.dur / 60)}min {Math.round(info.dur % 60)}s</div>
          </div>
        </div>
      )}
      {lookErr && <div className="err-msg" style={{ marginBottom: 12 }}>{lookErr}</div>}
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="field" style={{ width: 120, margin: 0 }}>
          <label>Início (s)</label>
          <input className="input" type="number" min={0} value={cfg.start ?? 0} onChange={(e) => patch({ start: Math.max(0, Number(e.target.value) || 0) })} />
        </div>
        <div className="field" style={{ width: 120, margin: 0 }}>
          <label>Fim (s)</label>
          <input className="input" type="number" min={0} value={cfg.end ?? 0} onChange={(e) => patch({ end: Math.max(0, Number(e.target.value) || 0) })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Mudo</label>
          <Toggle on={cfg.mute ?? true} onChange={(v) => patch({ mute: v })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Tocar até o fim</label>
          <Toggle on={cfg.play_full ?? true} onChange={(v) => patch({ play_full: v })} />
        </div>
      </div>
      <div className="hint" style={{ marginBottom: 14 }}>
        <b>Tocar até o fim LIGADO (padrão):</b> o vídeo roda COMPLETO — de 28 segundos a 3 horas — e a cena avança sozinha quando o YouTube terminar. O tempo da cena é ignorado neste modo.
        <br /><b>Desligado:</b> o vídeo é cortado no tempo da cena (ex.: 28 segundos).
      </div>
    </>
  );
}

/* ---------------- MP4 ---------------- */

function VideoForm({ cfg, patch }: { cfg: SceneConfig; patch: (p: Partial<SceneConfig>) => void }) {
  const [probe, setProbe] = useState<number | null>(null);

  async function handle(url: string) {
    patch({ video_url: url });
    setProbe(null);
    const d = await readMediaDuration(url, true);
    if (d > 0) { setProbe(Math.round(d)); patch({ video_duration: Math.round(d) }); }
  }

  return (
    <>
      <Field label="Arquivo de vídeo" hint="MP4 recomendado. A duração é detectada automaticamente.">
        <UploadField
          accept="video/mp4,video/webm" label="MP4 ou WebM até ~200MB" value={cfg.video_url || ''}
          onUploaded={(url) => handle(url)}
        />
      </Field>
      <Field label="Ou cole o link direto do vídeo">
        <input className="input" placeholder="https://.../video.mp4" value={cfg.video_url || ''} onChange={(e) => handle(e.target.value)} />
      </Field>
      {probe !== null && <div className="ok-msg" style={{ marginBottom: 12 }}>Duração detectada: {Math.floor(probe / 60)}min {probe % 60}s</div>}
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="field" style={{ margin: 0 }}>
          <label>Mudo</label>
          <Toggle on={cfg.video_mute ?? true} onChange={(v) => patch({ video_mute: v })} />
        </div>
      </div>
      <div className="hint" style={{ marginBottom: 14 }}>Com tempo da cena em 0, o vídeo toca inteiro e depois passa para a próxima.</div>
    </>
  );
}

/* ---------------- Imagem ---------------- */

function ImageForm({ cfg, patch }: { cfg: SceneConfig; patch: (p: Partial<SceneConfig>) => void }) {
  const f = { ...DEFAULT_FILTERS, ...(cfg.filters || {}) } as SceneConfig['filters'];
  const pf = (p: Partial<SceneConfig['filters']>) => patch({ filters: { ...f!, ...p } });

  return (
    <>
      <Field label="Imagem" hint="PNG, JPG, JPEG, WEBP, GIF, SVG e BMP - transparência suportada">
        <UploadField
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/bmp"
          label="Formatos aceitos: PNG, JPG, JPEG, WEBP, GIF, SVG, BMP"
          value={cfg.image_url || ''}
          validate={(file) => isImageFile(file.name) ? null : 'Formato não suportado. Use PNG, JPG, JPEG, WEBP, GIF, SVG ou BMP.'}
          onUploaded={(url) => patch({ image_url: url })}
        />
      </Field>
      <Field label="Ou cole o link da imagem">
        <input className="input" placeholder="https://.../foto.png" value={cfg.image_url || ''} onChange={(e) => patch({ image_url: e.target.value })} />
      </Field>

      {cfg.image_url && (
        <div style={{ textAlign: 'center' }}>
          <div className="preview-img-wrap">
            <img className="preview-media" src={cfg.image_url} alt="" style={{
              objectFit: cfg.fit || 'cover',
              transform: `rotate(${cfg.rotate || 0}deg) scaleX(${cfg.flip_h ? -1 : 1}) scaleY(${cfg.flip_v ? -1 : 1})`,
              borderRadius: cfg.radius || 0,
              border: cfg.border_w ? `${cfg.border_w}px solid ${cfg.border_color || '#fff'}` : 'none',
              opacity: (cfg.opacity ?? 100) / 100,
              filter: `brightness(${f!.brightness}%) contrast(${f!.contrast}%) saturate(${f!.saturate}%) blur(${f!.blur}px) grayscale(${f!.grayscale}%) sepia(${f!.sepia}%)`
            }} />
          </div>
        </div>
      )}

      <Field label="Preenchimento">
        <div className="seg">
          {[['cover', 'Preencher'], ['contain', 'Caber'], ['fill', 'Esticar']].map(([v, l]) => (
            <button key={v} className={(cfg.fit || 'cover') === v ? 'on' : ''} onClick={() => patch({ fit: v as any })}>{l}</button>
          ))}
        </div>
      </Field>
      <div className="row" style={{ marginBottom: 10 }}>
        <div className="field" style={{ margin: 0 }}>
          <label>Girar horizontal</label>
          <Toggle on={!!cfg.flip_h} onChange={(v) => patch({ flip_h: v })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Girar vertical</label>
          <Toggle on={!!cfg.flip_v} onChange={(v) => patch({ flip_v: v })} />
        </div>
        <div className="field grow" style={{ margin: 0 }}>
          <label>Fundo da cena</label>
          <input className="input" type="color" value={cfg.bg || '#000000'} onChange={(e) => patch({ bg: e.target.value })} />
        </div>
      </div>
      <RangeRow label="Rotação" value={cfg.rotate || 0} min={-180} max={180} unit="°" onChange={(v) => patch({ rotate: v })} />
      <RangeRow label="Cantos" value={cfg.radius || 0} min={0} max={200} unit="px" onChange={(v) => patch({ radius: v })} />
      <RangeRow label="Borda" value={cfg.border_w || 0} min={0} max={40} unit="px" onChange={(v) => patch({ border_w: v })} />
      <div className="row" style={{ marginBottom: 8 }}>
        <span className="hint" style={{ width: 90 }}>Cor da borda</span>
        <input className="color-in" type="color" value={cfg.border_color || '#FFFFFF'} onChange={(e) => patch({ border_color: e.target.value })} />
      </div>
      <RangeRow label="Transparência" value={cfg.opacity ?? 100} min={10} max={100} unit="%" onChange={(v) => patch({ opacity: v })} />
      <div style={{ borderTop: '1px solid var(--line)', margin: '12px 0' }} />
      <RangeRow label="Brilho" value={f!.brightness} min={0} max={200} unit="%" onChange={(v) => pf({ brightness: v })} />
      <RangeRow label="Contraste" value={f!.contrast} min={0} max={200} unit="%" onChange={(v) => pf({ contrast: v })} />
      <RangeRow label="Saturação" value={f!.saturate} min={0} max={300} unit="%" onChange={(v) => pf({ saturate: v })} />
      <RangeRow label="Desfoque" value={f!.blur} min={0} max={30} unit="px" onChange={(v) => pf({ blur: v })} />
      <RangeRow label="Preto e branco" value={f!.grayscale} min={0} max={100} unit="%" onChange={(v) => pf({ grayscale: v })} />
      <RangeRow label="Sépia" value={f!.sepia} min={0} max={100} unit="%" onChange={(v) => pf({ sepia: v })} />
      <button className="btn ghost small" onClick={() => patch({ filters: { ...DEFAULT_FILTERS } })}>Resetar filtros</button>
    </>
  );
}

/* ---------------- Texto ---------------- */

function TextForm({ cfg, patch }: { cfg: SceneConfig; patch: (p: Partial<SceneConfig>) => void }) {
  return (
    <>
      <Field label="Texto" hint="Use **texto** para destacar com a cor de destaque">
        <textarea className="textarea" rows={3} value={cfg.text || ''} onChange={(e) => patch({ text: e.target.value })} placeholder="Ex.: PROMOÇÃO **HOJE** até as 18h" />
      </Field>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="field grow" style={{ margin: 0 }}>
          <label>Fonte</label>
          <select className="select" value={cfg.font_family || 'Inter'} onChange={(e) => patch({ font_family: e.target.value })}>
            {FONTS.map((ft) => <option key={ft} value={ft}>{ft}</option>)}
          </select>
        </div>
        <div className="field" style={{ width: 110, margin: 0 }}>
          <label>Tamanho</label>
          <input className="input" type="number" min={10} max={400} value={cfg.font_size || 90} onChange={(e) => patch({ font_size: Number(e.target.value) || 90 })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Negrito</label>
          <Toggle on={!!cfg.bold} onChange={(v) => patch({ bold: v })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Itálico</label>
          <Toggle on={!!cfg.italic} onChange={(v) => patch({ italic: v })} />
        </div>
      </div>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="field" style={{ margin: 0 }}>
          <label>Cor da letra</label>
          <input className="color-in" type="color" value={cfg.font_color || '#FFFFFF'} onChange={(e) => patch({ font_color: e.target.value })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Cor de destaque</label>
          <input className="color-in" type="color" value={cfg.highlight_color || '#22C55E'} onChange={(e) => patch({ highlight_color: e.target.value })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Contorno</label>
          <Toggle on={!!cfg.outline} onChange={(v) => patch({ outline: v })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Sombra</label>
          <Toggle on={!!cfg.shadow} onChange={(v) => patch({ shadow: v })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Degrê</label>
          <Toggle on={!!cfg.gradient} onChange={(v) => patch({ gradient: v })} />
        </div>
      </div>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="field" style={{ margin: 0 }}>
          <label>Cor do contorno/degrê</label>
          <input className="color-in" type="color" value={cfg.outline_color || '#000000'} onChange={(e) => patch({ outline_color: e.target.value, gradient_color: e.target.value })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Fundo atrás do texto</label>
          <input className="color-in" type="color" value={cfg.text_bg_color || '#111827'} onChange={(e) => patch({ text_bg_color: e.target.value })} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Alinhamento</label>
          <div className="seg">
            {(['left', 'center', 'right'] as const).map((a) => (
              <button key={a} className={(cfg.align || 'center') === a ? 'on' : ''} onClick={() => patch({ align: a })}>{a === 'left' ? 'Esq' : a === 'center' ? 'Meio' : 'Dir'}</button>
            ))}
          </div>
        </div>
      </div>
      <RangeRow label="Fundo (opacidade)" value={cfg.text_bg_opacity ?? 0} min={0} max={100} unit="%" onChange={(v) => patch({ text_bg_opacity: v })} />
      <RangeRow label="Respiro vertical" value={cfg.padding_v ?? 30} min={0} max={120} unit="px" onChange={(v) => patch({ padding_v: v })} />
      <Field label="Fundo da cena">
        <input className="input" type="color" value={cfg.bg || '#000000'} onChange={(e) => patch({ bg: e.target.value })} style={{ width: 60, padding: 2 }} />
      </Field>
    </>
  );
}

/* ---------------- Clima ---------------- */

function WeatherForm({ cfg, patch }: { cfg: SceneConfig; patch: (p: Partial<SceneConfig>) => void }) {
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState('');

  async function runTest() {
    setTesting(true); setTest('');
    try {
      const w = await fetchWeather(cfg.weather_mode || 'ip', cfg.weather_city || '');
      setTest(`${w.city}: ${w.temp}°C, sensação ${w.feels}°C, umidade ${w.humidity}% - OK`);
    } catch (e: any) { setTest('Falhou: ' + (e.message || 'erro')); }
    setTesting(false);
  }

  return (
    <>
      <Field label="Localização">
        <div className="seg">
          <button className={(cfg.weather_mode || 'ip') === 'gps' ? 'on' : ''} onClick={() => patch({ weather_mode: 'gps' })}>GPS da TV</button>
          <button className={(cfg.weather_mode || 'ip') === 'ip' ? 'on' : ''} onClick={() => patch({ weather_mode: 'ip' })}>Por IP</button>
          <button className={(cfg.weather_mode || 'ip') === 'city' ? 'on' : ''} onClick={() => patch({ weather_mode: 'city' })}>Cidade manual</button>
        </div>
      </Field>
      {(cfg.weather_mode || 'ip') === 'city' && (
        <Field label="Cidade">
          <input className="input" value={cfg.weather_city || ''} onChange={(e) => patch({ weather_city: e.target.value })} placeholder="Ex.: São Paulo, SP" />
        </Field>
      )}
      <Field label="Tema" hint="AUTOMÁTICO e EM TEMPO REAL: o Céu animado muda com o clima atual (sol, nublado, chuva, trovoada, neve) e com a hora — de dia mostra sol/nuvens, quando escurece vira noite estrelada com lua, montanhas e estrelas cadentes. Noite/Aurora são sempre noturnos; Ondas troca de paleta dia/noite; Mínimo mostra só o número grande.">
        <div className="seg">
          {([
            ['ceu', 'Céu (auto tempo real)'], ['noite', 'Noite estrelada'], ['aurora', 'Aurora'], ['ondas', 'Ondas do mar'], ['padrao', 'Padrão'], ['minimalista', 'Mínimo'], ['detalhado', 'Detalhado']
          ] as Array<[string, string]>).map(([v, l]) => (
            <button key={v} className={(cfg.weather_theme || 'ceu') === v ? 'on' : ''} onClick={() => patch({ weather_theme: v as any })}>{l}</button>
          ))}
        </div>
      </Field>
      <Field label="Imagem de fundo (opcional)" hint="PNG, JPG, JPEG, WEBP, GIF, SVG e BMP. É convertida para JPG automaticamente (TV Box não abre WEBP direito) e salva com URL pública.">
        <UploadField
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/bmp"
          label="Formatos aceitos: PNG, JPG, JPEG, WEBP, GIF, SVG, BMP — convertida para JPG no upload"
          value={cfg.weather_bg_image || ''}
          validate={(f) => isImageFile(f.name) ? null : 'Formato não suportado. Use PNG, JPG, JPEG, WEBP, GIF, SVG ou BMP.'}
          asJpeg
          onUploaded={(url) => patch({ weather_bg_image: url })}
        />
      </Field>
      {cfg.weather_bg_image && (
        <button className="btn danger small" style={{ marginBottom: 12 }} onClick={() => patch({ weather_bg_image: '' })}>Remover imagem de fundo</button>
      )}
      <div className="row" style={{ marginBottom: 14 }}>
        <span className="muted">Mostrar relógio e data</span>
        <Toggle on={cfg.weather_show_clock ?? true} onChange={(v) => patch({ weather_show_clock: v })} />
      </div>
      <div className="hint" style={{ marginBottom: 12 }}>A cena mostra temperatura, sensação, mínima/máxima, umidade, vento, relógio, data e previsão de 5 dias. Atualiza sozinha a cada 10 minutos.</div>
      <button className="btn ghost" onClick={runTest} disabled={testing}>{testing ? 'Testando...' : 'Testar clima agora'}</button>
      {test && <div className={test.includes('OK') ? 'ok-msg' : 'err-msg'} style={{ marginTop: 10 }}>{test}</div>}
    </>
  );
}

/* ---------------- RSS ---------------- */

function RssForm({ cfg, patch }: { cfg: SceneConfig; patch: (p: Partial<SceneConfig>) => void }) {
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState<RssFeedTest[]>([]);

  async function runTest() {
    setTesting(true); setResults([]);
    try {
      const res = await testRss(cfg.rss_url || '');
      setResults(res);
    } catch (e: any) {
      setResults([{ url: cfg.rss_url || '', ok: false, count: 0, error: e.message || 'falhou', attempts: [] }]);
    }
    setTesting(false);
  }

  return (
    <>
      <Field label="Link do feed RSS" hint="Aceita vários feeds separados por ; — de 4 em 4 manchetes de cada, misturadas. Feed com fotos: https://playmakerbrasil.com.br/feed/">
        <input className="input" value={cfg.rss_url || ''} onChange={(e) => patch({ rss_url: e.target.value })} placeholder="https://playmakerbrasil.com.br/feed/" />
      </Field>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="field grow" style={{ margin: 0 }}>
          <label>Nome da fonte (opcional)</label>
          <input className="input" value={cfg.rss_label || ''} onChange={(e) => patch({ rss_label: e.target.value })} placeholder="Deixa o nome do feed" />
        </div>
        <div className="field" style={{ width: 130, margin: 0 }}>
          <label>Troca a cada (s)</label>
          <input className="input" type="number" min={3} max={120} value={cfg.rss_rotate ?? 12} onChange={(e) => patch({ rss_rotate: Math.max(3, Number(e.target.value) || 12) })} />
        </div>
      </div>
      <div className="hint" style={{ marginBottom: 12 }}>Mostra manchete, foto e fonte, trocando automaticamente. Atualiza sozinho a cada 10 minutos; se a internet falhar, usa as últimas manchetes salvas na TV.</div>
      <button className="btn ghost" onClick={runTest} disabled={testing || !cfg.rss_url}>{testing ? 'Testando...' : 'Testar feed agora'}</button>
      {results.map((r, i) => (
        <div key={r.url || i} className={r.ok ? 'ok-msg' : 'err-msg'} style={{ marginTop: 10 }}>
          <b style={{ wordBreak: 'break-all' }}>{r.url || 'Feed'}</b>
          <div>{r.ok ? `${r.count} manchetes carregadas` : r.error}</div>
          {r.attempts.length > 0 && (
            <div style={{ fontSize: 12, opacity: .85, marginTop: 4 }}>
              {r.attempts.map((a, j) => (
                <div key={j}>
                  {a.via}: {a.status ? `HTTP ${a.status}` : a.error}
                  {a.status && a.error ? ` (${a.error})` : ''} — {a.requestedUrl.length > 60 ? a.requestedUrl.slice(0, 60) + '...' : a.requestedUrl}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </>
  );
}

/* ---------------- Site / Link ---------------- */

function SiteForm({ cfg, patch }: { cfg: SceneConfig; patch: (p: Partial<SceneConfig>) => void }) {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  async function runTest() {
    setTesting(true); setResult(null);
    try {
      const r = await fetch('/api/checkframe?url=' + encodeURIComponent(cfg.site_url || ''));
      const d = await r.json();
      if (d && d.embeddable) {
        setResult({ ok: true, msg: 'Parece permitido: este site deve abrir dentro da TV.' });
      } else {
        setResult({ ok: false, msg: 'Provavelmente bloqueado' + (d && d.reason ? ` (${d.reason})` : '') + '. Na TV, a cena mostra um aviso com QR code do link e avança no tempo normal.' });
      }
    } catch {
      setResult({ ok: false, msg: 'Verificação indisponível agora (a função /api/checkframe é publicada junto com o app na Vercel).' });
    }
    setTesting(false);
  }

  return (
    <>
      <Field label="Endereço do site" hint="Cole o link completo, começando com https:// — ideal para dashboards públicos e telas de fila">
        <input className="input" value={cfg.site_url || ''} onChange={(e) => patch({ site_url: e.target.value })} placeholder="https://exemplo.com/painel" />
      </Field>
      <RangeRow label="Zoom da página" value={cfg.site_zoom ?? 100} min={50} max={150} unit="%" onChange={(v) => patch({ site_zoom: v })} />
      <Field label="Atualizar a página (minutos)" hint="0 = não atualizar automaticamente">
        <input className="input" style={{ width: 130 }} type="number" min={0} max={240} value={cfg.site_refresh_min ?? 0}
          onChange={(e) => patch({ site_refresh_min: Math.max(0, Number(e.target.value) || 0) })} />
      </Field>
      <div className="row" style={{ marginBottom: 10 }}>
        <span className="muted">Rolar a página devagar (automaticamente)</span>
        <Toggle on={!!cfg.site_scroll} onChange={(v) => patch({ site_scroll: v })} />
      </div>
      {!!cfg.site_scroll && (
        <RangeRow label="Velocidade da rolagem" value={cfg.site_scroll_speed ?? 40} min={10} max={150} unit="px/s" onChange={(v) => patch({ site_scroll_speed: v })} />
      )}
      <button className="btn ghost" onClick={runTest} disabled={testing || !cfg.site_url}>{testing ? 'Testando...' : 'Testar link'}</button>
      {result && <div className={result.ok ? 'ok-msg' : 'err-msg'} style={{ marginTop: 10 }}>{result.msg}</div>}
      <div className="hint" style={{ marginTop: 10 }}>Sites que exigem login podem não funcionar dentro da TV. O aviso de bloqueio aparece automaticamente na TV quando o site não permite incorporação.</div>
    </>
  );
}

/* ---------------- Animações ---------------- */

function AnimForm({ cfg, patch }: { cfg: SceneConfig; patch: (p: Partial<SceneConfig>) => void }) {
  return (
    <div className="card" style={{ marginTop: 16, background: 'var(--bg)' }}>
      <div className="card-title">Animações e transição</div>
      <div className="row" style={{ marginBottom: 10 }}>
        <div className="field" style={{ margin: 0 }}>
          <label>Entrada</label>
          <select className="select" style={{ width: 120 }} value={cfg.anim_in || 'fade'} onChange={(e) => patch({ anim_in: e.target.value })}>
            {ANIMS_IN.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Saída</label>
          <select className="select" style={{ width: 120 }} value={cfg.anim_out || 'fade'} onChange={(e) => patch({ anim_out: e.target.value })}>
            {ANIMS_OUT.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Contínua</label>
          <select className="select" style={{ width: 120 }} value={cfg.anim_loop || 'none'} onChange={(e) => patch({ anim_loop: e.target.value })}>
            {ANIMS_LOOP.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Transição</label>
          <select className="select" style={{ width: 120 }} value={cfg.transition || 'fade'} onChange={(e) => patch({ transition: e.target.value })}>
            {TRANSITIONS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div className="field" style={{ width: 110, margin: 0 }}>
          <label>Velocidade (s)</label>
          <input className="input" type="number" min={0.2} max={6} step={0.1} value={cfg.anim_speed ?? 0.6} onChange={(e) => patch({ anim_speed: Number(e.target.value) || 0.6 })} />
        </div>
        <div className="field" style={{ width: 110, margin: 0 }}>
          <label>Atraso (s)</label>
          <input className="input" type="number" min={0} max={10} step={0.1} value={cfg.anim_delay ?? 0} onChange={(e) => patch({ anim_delay: Number(e.target.value) || 0 })} />
        </div>
      </div>
    </div>
  );
}
