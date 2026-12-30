import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Scene, Tv, Ticker, Partner, Priority } from '../../lib/types';
import SceneView from './SceneView';
import TickerView from './TickerView';
import { ErrorBoundary } from '../ui';

type QueueItem = { kind: 'scene'; scene: Scene; dur: number } | { kind: 'partner'; partner: Partner; dur: number };

const PRIO_INTERVAL: Record<Priority, number> = { premium: 2, destaque: 4, padrao: 6 };
const PRIO_RANK: Record<Priority, number> = { premium: 0, destaque: 1, padrao: 2 };

export default function TVPlayer({ code }: { code: string }) {
  const [tv, setTv] = useState<Tv | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [tickers, setTickers] = useState<Ticker[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [idx, setIdx] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [idleCursor, setIdleCursor] = useState(false);
  const idxRef = useRef(0);
  const advancingRef = useRef(false);
  const pid = tv?.playlist_id || null;

  idxRef.current = idx;

  // carrega a TV pelo codigo
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase.from('tvs').select('*').eq('code', code).maybeSingle();
      if (!alive) return;
      if (!data) { setNotFound(true); return; }
      setTv(data as Tv);
      setReady(true);
      await heartbeat(code);
    })();
    return () => { alive = false; };
  }, [code]);

  async function heartbeat(c: string) {
    try { await supabase.from('tvs').update({ last_seen: new Date().toISOString() }).eq('code', c); } catch { /* segue */ }
  }

  // heartbeat a cada 20s + sincronia de orientacao/playlist
  useEffect(() => {
    if (!code) return;
    const iv = setInterval(() => heartbeat(code), 20000);
    return () => clearInterval(iv);
  }, [code]);

  // carrega cenas/letreiros/parceiros conforme a playlist
  useEffect(() => {
    if (!ready || !tv) return;
    const uidOwner = (tv as any).user_id;
    (async () => {
      if (pid) {
        const { data } = await supabase.from('scenes').select('*').eq('playlist_id', pid).order('position', { ascending: true });
        setScenes(((data || []) as Scene[]).filter((s) => s.active));
        const { data: tk } = await supabase.from('tickers').select('*').eq('playlist_id', pid);
        setTickers(((tk || []) as Ticker[]).filter((t) => t.active));
      } else {
        setScenes([]); setTickers([]);
      }
      if (uidOwner) {
        const { data: pt } = await supabase.from('partners').select('*').eq('user_id', uidOwner).order('created_at', { ascending: true });
        setPartners(((pt || []) as Partner[]).filter((p) => p.active).sort((a, b) => PRIO_RANK[a.priority] - PRIO_RANK[b.priority]));
      }
    })();

    const ch = supabase.channel('tv-' + code)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scenes', filter: pid ? `playlist_id=eq.${pid}` : undefined }, async () => {
        if (!pid) return;
        const { data } = await supabase.from('scenes').select('*').eq('playlist_id', pid).order('position', { ascending: true });
        setScenes(((data || []) as Scene[]).filter((s) => s.active));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickers', filter: pid ? `playlist_id=eq.${pid}` : undefined }, async () => {
        if (!pid) return;
        const { data } = await supabase.from('tickers').select('*').eq('playlist_id', pid);
        setTickers(((data || []) as Ticker[]).filter((t) => t.active));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'playlists', filter: `id=eq.${pid || '00000000-0000-0000-0000-000000000000'}` }, async () => {
        const { data } = await supabase.from('tvs').select('*').eq('code', code).maybeSingle();
        if (data) setTv(data as Tv);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tvs', filter: `id=eq.${tv.id}` }, async () => {
        const { data } = await supabase.from('tvs').select('*').eq('code', code).maybeSingle();
        if (data) setTv(data as Tv);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'partners', filter: uidOwner ? `user_id=eq.${uidOwner}` : undefined }, async () => {
        if (!uidOwner) return;
        const { data } = await supabase.from('partners').select('*').eq('user_id', uidOwner).order('created_at', { ascending: true });
        setPartners(((data || []) as Partner[]).filter((p) => p.active).sort((a, b) => PRIO_RANK[a.priority] - PRIO_RANK[b.priority]));
      })
      .subscribe();

    return () => { supabase.removeChannel(ch); };
  }, [ready, tv?.id, pid]);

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

  // reinicia o indice quando a fila muda de tamanho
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
    }, 450);
  }, [queue]);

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

  // cursor esconde depois de 3s parado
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
          <p>Esta TV está pronta e conectada.</p>
          <p>Atribua uma playlist no painel para começar a exibir.</p>
        </div>
      </div>
    );
  }

  const orientation = tv?.orientation || 'landscape';
  const activeTickers = tickers.filter((t) => t.active);
  const sceneToRender: Scene | null = current.kind === 'scene' ? current.scene : null;

  return (
    <div className={'tv-root' + (idleCursor ? ' tv-hidden-cursor' : '')} data-orientation={orientation}>
      {sceneToRender && (
        <div key={sceneToRender.id} className={animClass(sceneToRender.config, leaving)} style={{ position: 'absolute', inset: 0 }}>
          <ErrorBoundary>
            <SceneView
              scene={sceneToRender}
              orientation={orientation}
              scenes={scenes}
              onEnded={advance}
              tickers={activeTickers}
            />
          </ErrorBoundary>
        </div>
      )}
      {current.kind === 'partner' && (
        <div key={'p-' + current.partner.id} className={animClass({}, leaving)} style={{ position: 'absolute', inset: 0 }}>
          <ErrorBoundary>
            <PartnerSlide partner={current.partner} />
          </ErrorBoundary>
        </div>
      )}

      {activeTickers.map((t) => <TickerView key={t.id} ticker={t} playlistId={pid!} />)}

      <div className="tv-hint" style={{ opacity: idleCursor ? 0 : 0.9, transition: 'opacity 1s' }}>
        Toque na tela para entrar em tela cheia
      </div>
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
