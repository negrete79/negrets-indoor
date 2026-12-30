import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, restGet } from '../../lib/supabase';
import { PlaylistSide, Scene, Tv, Ticker, Partner, Priority, SceneConfig } from '../../lib/types';
import SceneView from './SceneView';
import TickerView from './TickerView';
import SideLayer from './SideLayer';
import { ErrorBoundary } from '../ui';

type QueueItem = { kind: 'scene'; scene: Scene; dur: number } | { kind: 'partner'; partner: Partner; dur: number };

const PRIO_INTERVAL: Record<Priority, number> = { premium: 2, destaque: 4, padrao: 6 };
const PRIO_RANK: Record<Priority, number> = { premium: 0, destaque: 1, padrao: 2 };

interface TvCache { tv: Tv | null; scenes: Scene[]; tickers: Ticker[]; partners: Partner[]; playlist: any }

function readCache(code: string): TvCache | null {
  try {
    const raw = localStorage.getItem('negrets_tv_' + code);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function writeCache(code: string, c: TvCache) {
  try { localStorage.setItem('negrets_tv_' + code, JSON.stringify(c)); } catch { /* best-effort */ }
}

export default function TVPlayer({ code }: { code: string }) {
  const [tv, setTv] = useState<Tv | null>(null);
  const [playlist, setPlaylist] = useState<any>(null);
  const [notFound, setNotFound] = useState(false);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [tickers, setTickers] = useState<Ticker[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [usingCache, setUsingCache] = useState(false);
  const [idx, setIdx] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [idleCursor, setIdleCursor] = useState(false);
  const [paused, setPaused] = useState(false);
  // rotacao da tela: 0, 90, 180, 270 (banco > localStorage)
  const [rotOverride, setRotOverride] = useState<number | null>(() => {
    try { const v = Number(localStorage.getItem('negrets_rot_' + code)); return isNaN(v) ? null : v; } catch { return null; }
  });
  // girar a tela localmente pelo botao da TV (nao altera a configuracao do painel)
  const [oriOverride, setOriOverride] = useState<string | null>(() => {
    try { return sessionStorage.getItem('negrets_ori_' + code); } catch { return null; }
  });
  const idxRef = useRef(0);
  const advancingRef = useRef(false);
  const pid = tv?.playlist_id || null;
  const tvRef = useRef<Tv | null>(null);

  idxRef.current = idx;
  tvRef.current = tv;

  async function heartbeat(c: string) {
    try { await supabase.from('tvs').update({ last_seen: new Date().toISOString() }).eq('code', c); } catch { /* segue */ }
  }

  // Leitura da configuracao via REST sem cache (?t=timestamp + no-store):
  // sempre nova do Supabase, sem login (anon). Se falhar ou voltar vazio,
  // usa a ultima configuracao salva em cache local e re-tenta em 10s.
  const loadAll = useCallback(async () => {
    try {
      const tvArr = await restGet('tvs', { code: `eq.${code}`, select: '*' });
      const t = (tvArr[0] || null) as Tv | null;
      if (t) {
        setTv(t); setNotFound(false); setUsingCache(false); setReady(true);
        await heartbeat(code);
        const uidOwner = (t as any).user_id;
        let pl: any = null;
        if (t.playlist_id) {
          const [plArr, sc, tk, pt] = await Promise.all([
            restGet('playlists', { id: `eq.${t.playlist_id}`, select: '*' }),
            restGet('scenes', { playlist_id: `eq.${t.playlist_id}`, order: 'position.asc', select: '*' }),
            restGet('tickers', { playlist_id: `eq.${t.playlist_id}`, select: '*' }),
            uidOwner ? restGet('partners', { user_id: `eq.${uidOwner}`, order: 'created_at.asc', select: '*' }) : Promise.resolve([])
          ]);
          pl = plArr[0] || null;
          const scenesList = (sc as Scene[]).filter((s) => s.active);
          const tickersList = (tk as Ticker[]).filter((x) => x.active);
          const partnersList = ((pt as Partner[]) || []).filter((p) => p.active).sort((a, b) => PRIO_RANK[a.priority] - PRIO_RANK[b.priority]);
          setPlaylist(pl);
          setScenes(scenesList); setTickers(tickersList); setPartners(partnersList);
          writeCache(code, { tv: t, playlist: pl, scenes: scenesList, tickers: tickersList, partners: partnersList });
        } else {
          setPlaylist(null); setScenes([]); setTickers([]);
        }
      } else {
        // codigo ainda nao existe (ou Supabase vazio): tenta cache e re-tenta
        const c = readCache(code);
        if (c && c.tv) {
          setTv(c.tv); setPlaylist(c.playlist); setScenes(c.scenes || []); setTickers(c.tickers || []); setPartners(c.partners || []);
          setUsingCache(true); setReady(true); setNotFound(false);
        } else if (!tvRef.current) {
          setNotFound(true);
        }
      }
    } catch (e: any) {
      console.error('[TV] Supabase falhou, usando cache local:', e?.message || e);
      const c = readCache(code);
      if (c && c.tv) {
        setTv(c.tv); setPlaylist(c.playlist); setScenes(c.scenes || []); setTickers(c.tickers || []); setPartners(c.partners || []);
        setUsingCache(true); setReady(true); setNotFound(false);
      }
      setTimeout(() => { loadAll(); }, 10000); // tenta de novo em 10s
    }
  }, [code]);

  // carga inicial + re-leitura a cada 60s (sem recarregar a pagina)
  useEffect(() => {
    let alive = true;
    loadAll();
    const iv = setInterval(() => { if (alive) loadAll(); }, 60000);
    return () => { alive = false; clearInterval(iv); };
  }, [code, loadAll]);

  // realtime: atualizacoes do painel chegam sem recarregar
  useEffect(() => {
    if (!tv?.id || !pid) return;
    const uidOwner = (tv as any).user_id;
    const ch = supabase.channel('tv-' + code)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scenes', filter: `playlist_id=eq.${pid}` }, () => { loadAll(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickers', filter: `playlist_id=eq.${pid}` }, () => { loadAll(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'playlists', filter: `id=eq.${pid}` }, () => { loadAll(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tvs', filter: `id=eq.${tv.id}` }, () => { loadAll(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'partners', filter: uidOwner ? `user_id=eq.${uidOwner}` : undefined }, () => { loadAll(); })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [tv?.id, pid, code, loadAll]);

  // heartbeat a cada 20s
  useEffect(() => {
    if (!code) return;
    const iv = setInterval(() => heartbeat(code), 20000);
    return () => clearInterval(iv);
  }, [code]);

  // fila com parceiros intercalados
  const queue: QueueItem[] = useMemo(() => {
    const out: QueueItem[] = [];
    const sorted = [...scenes].sort((a, b) => a.position - b.position);
    let pIdx = 0;
    let count = 0;
    for (const s of sorted) {
      out.push({ kind: 'scene', scene: s, dur: sceneDuration(s) });
      count++;
      const next = partners[pIdx % Math.max(1, partners.length)];
      if (partners.length && next && count >= PRIO_INTERVAL[next.priority]) {
        out.push({ kind: 'partner', partner: next, dur: Math.max(3, next.display_sec || 8) });
        pIdx++;
        count = 0;
      }
    }
    return out;
  }, [scenes, partners]);

  useEffect(() => { setIdx((i) => Math.min(i, Math.max(0, queue.length - 1))); }, [queue.length]);

  const current = queue[Math.min(idx, queue.length - 1)];

  const advance = useCallback(() => {
    if (!queue.length || advancingRef.current) return;
    advancingRef.current = true;
    setLeaving(true);
    setTimeout(() => {
      setLeaving(false);
      advancingRef.current = false;
      setIdx((i) => {
        const next = i + 1;
        if (queue[next]) {
          const item = queue[next];
          if (item.kind === 'partner') countView(item.partner);
        }
        return next >= queue.length ? 0 : next;
      });
    }, 400);
  }, [queue]);

  function goPrev() {
    if (!queue.length) return;
    advancingRef.current = false;
    setLeaving(false);
    setIdx((i) => (i - 1 + queue.length) % queue.length);
  }

  function countView(p: Partner) {
    (async () => {
      try {
        const { data } = await supabase.from('partners').select('views').eq('id', p.id).maybeSingle();
        if (data) await supabase.from('partners').update({ views: (data.views || 0) + 1 }).eq('id', p.id);
      } catch { /* segue */ }
    })();
  }

  // timer da cena
  useEffect(() => {
    if (!current) return;
    if (current.dur <= 0) return;
    const t = setTimeout(advance, current.dur * 1000);
    return () => clearTimeout(t);
  }, [current, advance]);

  // cursor/botoes somem apos 3s parados (mouse, toque ou controle)
  useEffect(() => {
    let t: any;
    const reset = () => { setIdleCursor(false); clearTimeout(t); t = setTimeout(() => setIdleCursor(true), 3000); };
    ['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, reset));
    reset();
    return () => { ['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach((ev) => window.removeEventListener(ev, reset)); clearTimeout(t); };
  }, []);

  // tela cheia no primeiro toque
  useEffect(() => {
    const go = () => {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => { });
    };
    window.addEventListener('click', go, { once: true });
    window.addEventListener('touchstart', go, { once: true });
    return () => { window.removeEventListener('click', go); window.removeEventListener('touchstart', go); };
  }, []);

  if (notFound) {
    return (
      <div className="tv-wait">
        <h1>NEGRET'S INDOOR</h1>
        <div className="code">{code}</div>
        <p>Código de TV não encontrado. Confira o link no painel.</p>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="tv-wait">
        <h1>NEGRET'S INDOOR</h1>
        <div className="spin" />
      </div>
    );
  }

  if (!pid || queue.length === 0) {
    return (
      <div className="tv-root">
        <div className="tv-wait">
          <h1>NEGRET'S INDOOR</h1>
          <div className="code">{tv?.code || code}</div>
          <p>Esta TV está pronta e conectada{usingCache ? ' (modo offline)' : ''}.</p>
          <p>Atribua uma playlist no painel para começar a exibir.</p>
        </div>
      </div>
    );
  }

  const baseOrientation = tv?.orientation || 'landscape';
  // rotacao fisica da tela: 0, 90, 180, 270 (banco > localStorage)
  const rotation = (typeof tv?.rotation === 'number' ? tv.rotation : (rotOverride ?? 0) % 360 + 360) % 360;
  const activeTickers = tickers.filter((t) => t.active);
  const sceneToRender: Scene | null = current.kind === 'scene' ? current.scene : null;
  const sideL: PlaylistSide = (playlist as any)?.side_left || (tv as any)?.side_left || {};
  const sideR: PlaylistSide = (playlist as any)?.side_right || (tv as any)?.side_right || {};
  const sideLOn = !!sideL.enabled && (sideL.type || 'none') !== 'none';
  const sideROn = !!sideR.enabled && (sideR.type || 'none') !== 'none';
  const landscape = baseOrientation === 'landscape';
  const weatherCfg: SceneConfig | undefined = scenes.find((s) => s.type === 'weather')?.config;
  // item unico de video (youtube/mp4) repete sozinho para sempre
  const singleVideoLoop = queue.length === 1 && current.kind === 'scene' &&
    (current.scene.type === 'video' || (current.scene.type === 'youtube' && current.scene.config.play_full !== false));

  // palco fisico: em 90/270 troca largura e altura para nada cortar
  const stageStyle: React.CSSProperties = rotation === 90 || rotation === 270
    ? { width: '100vh', height: '100vw', left: '50%', top: '50%', transform: `translate(-50%, -50%) rotate(${rotation}deg)` }
    : rotation === 180
      ? { width: '100%', height: '100%', left: 0, top: 0, transform: `rotate(180deg)` }
      : { width: '100%', height: '100%', left: 0, top: 0 };

  const centerStyle: React.CSSProperties = landscape
    ? { left: sideLOn ? '20%' : '0', right: sideROn ? '20%' : '0', top: 0, bottom: 0 }
    : { left: 0, right: 0, top: sideLOn ? '14%' : '0', bottom: sideROn ? '14%' : '0' };

  return (
    <div className={'tv-root' + (idleCursor ? ' tv-hidden-cursor' : '')} data-orientation={landscape ? 'landscape' : 'portrait'}>
      <div className="tv-stage" style={{ position: 'absolute', ...stageStyle }}>
        <div className="tv-center" style={{ position: 'absolute', zIndex: 1, ...centerStyle }}>
          {sceneToRender && (
            <div key={sceneToRender.id} className={animClass(sceneToRender.config, leaving)} style={{ position: 'absolute', inset: 0 }}>
              <ErrorBoundary onError={advance}>
                <SceneView
                  scene={sceneToRender}
                  orientation={landscape ? 'landscape' : 'portrait'}
                  scenes={scenes}
                  onEnded={advance}
                  tickers={activeTickers}
                  loop={singleVideoLoop}
                  paused={paused}
                />
              </ErrorBoundary>
            </div>
          )}
          {current.kind === 'partner' && (
            <div key={'p-' + current.partner.id} className={animClass({}, leaving)} style={{ position: 'absolute', inset: 0 }}>
              <ErrorBoundary onError={advance}>
                <PartnerSlide partner={current.partner} />
              </ErrorBoundary>
            </div>
          )}
        </div>

        {sideLOn && (
          <div className="tv-side tv-side-left" style={{ zIndex: 3 }}>
            <SideLayer side={sideL} weatherCfg={weatherCfg} orientation={landscape ? 'landscape' : 'portrait'} />
          </div>
        )}
        {sideROn && (
          <div className="tv-side tv-side-right" style={{ zIndex: 3 }}>
            <SideLayer side={sideR} weatherCfg={weatherCfg} orientation={landscape ? 'landscape' : 'portrait'} />
          </div>
        )}

        {activeTickers.map((t) => <TickerView key={t.id} ticker={t} playlistId={pid!} />)}
      </div>

      <div className="tv-commands" style={{ opacity: idleCursor ? 0 : 1, pointerEvents: idleCursor ? 'none' : 'auto' }}>
        <button title="Tela cheia" onClick={(ev) => {
          ev.stopPropagation();
          try {
            if (document.fullscreenElement) document.exitFullscreen();
            else document.documentElement.requestFullscreen();
          } catch { /* segue */ }
        }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" /></svg>
        </button>
        <button title="Girar tela (0/90/180/270)" onClick={(ev) => {
          ev.stopPropagation();
          const next = (rotation + 90) % 360;
          setRotOverride(next);
          try { localStorage.setItem('negrets_rot_' + code, String(next)); } catch { /* segue */ }
          // salva no Supabase por codigo da TV: o painel ve a mesma rotacao
          (async () => {
            try {
              await supabase.from('tvs').update({ rotation: next }).eq('code', code);
              await heartbeat(code);
            } catch { /* segue */ }
          })();
        }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>
        </button>
        <button title="Anterior" onClick={(ev) => { ev.stopPropagation(); setPaused(false); goPrev(); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zM20 6l-10 6 10 6z" /></svg>
        </button>
        <button title={paused ? 'Tocar' : 'Pausar'} onClick={(ev) => { ev.stopPropagation(); setPaused(!paused); }}>
          {paused
            ? <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
            : <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>}
        </button>
        <button title="Próximo" onClick={(ev) => { ev.stopPropagation(); setPaused(false); advance(); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM4 6l10 6-10 6z" /></svg>
        </button>
      </div>

      <div className="tv-hint" style={{ opacity: idleCursor ? 0 : 0.9, transition: 'opacity 1s' }}>
        Toque na tela para entrar em tela cheia
      </div>

      <button
        className="tv-rotate"
        style={{ opacity: idleCursor ? 0 : 1, pointerEvents: idleCursor ? 'none' : 'auto' }}
        title="Girar a tela entre horizontal e vertical (ajuste local)"
        onClick={(ev) => {
          ev.stopPropagation();
          const next = baseOrientation === 'landscape' ? 'portrait' : 'landscape';
          setOriOverride(next);
          try { sessionStorage.setItem('negrets_ori_' + code, next); } catch { /* segue */ }
        }}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 6 }}><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>
        Girar tela ({landscape ? 'horizontal' : 'vertical'})
      </button>
    </div>
  );
}

function animClass(cfg: any, leaving: boolean): string {
  if (leaving) return `an-out-${cfg?.anim_out && cfg.anim_out !== 'none' ? cfg.anim_out : 'fade'}`;
  const a = cfg?.anim_in;
  if (!a || a === 'none') return '';
  return `an-in-${a}`;
}

// Tempo efetivo de exibicao da cena.
// YouTube: se "Tocar ate o fim" estiver LIGADO (padrao), o video roda COMPLETO
// e quem avanca e o ENDED do player — funciona igual para 28 segundos ou 3
// horas de video. Desligado, o tempo configurado na cena governa.
// MP4: duracao configurada menor que o video vence; maior ou em branco usa a
// duracao real do arquivo; sem prazo conhecido, espera o fim.
function sceneDuration(s: Scene): number {
  const cfg = s.config || {};
  const conf = s.duration_sec || 0;
  if (s.type === 'youtube') {
    const playFull = cfg.play_full !== false;
    if (playFull) return 0; // video completo: avanca no ENDED (ou no fim configurado)
    if (conf > 0) return Math.max(3, conf);
    const start = Math.max(0, cfg.start || 0);
    const end = Math.max(0, cfg.end || 0);
    const real = end > start ? end : (cfg.yt_duration ? Math.max(0, cfg.yt_duration - start) : 0);
    return real > 0 ? Math.max(3, real) : 0;
  }
  if (s.type === 'video') {
    const real = cfg.video_duration || 0;
    if (conf > 0 && real > 0) return Math.max(3, Math.min(conf, real));
    if (conf > 0) return Math.max(3, conf);
    if (real > 0) return Math.max(3, real);
    return 0;
  }
  return Math.max(3, conf || 15);
}

function PartnerSlide({ partner }: { partner: Partner }) {
  return (
    <div className="pv">
      <span className="pv-tag">{partner.priority === 'premium' ? 'Premium' : partner.priority === 'destaque' ? 'Destaque' : 'Parceiro'}</span>
      <div className="pv-card">
        {partner.logo_url && <img className="pv-logo" src={partner.logo_url} alt="" />}
        <div className="pv-name">{partner.name}</div>
        {partner.message && <div className="pv-msg">{partner.message}</div>}
        {partner.whatsapp && <div className="pv-wa">WhatsApp: {partner.whatsapp}</div>}
      </div>
    </div>
  );
}
