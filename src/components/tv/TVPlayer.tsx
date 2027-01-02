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

// Leitura rapida (TV + playlist: girar e zonas) a cada 4s; leitura completa a cada 60s.
const POLL_LIGHT_MS = 4000;
const POLL_FULL_MS = 60000;
const HEARTBEAT_MS = 20000;
const RETRY_MS = 10000;
const ERROR_SKIP_MS = 3500; // varias cenas: mostra o erro e pula
const ERROR_RETRY_MS = 30000; // cena unica: mostra o erro e tenta de novo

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

// Assinatura estavel dos dados: o estado so muda quando o conteudo realmente
// mudou. Uma re-leitura com os mesmos dados nao reinicia timers nem videos.
function sig(v: any): string {
  try { return JSON.stringify(v); } catch { return String(Date.now()) + Math.random(); }
}
function fromSig(s: string | undefined, fallback: any) {
  try { return s === undefined ? fallback : JSON.parse(s); } catch { return fallback; }
}

// Rotacao fisica normalizada: 0, 90, 180 ou 270.
export function normRotation(r: any): number {
  const n = Number(r);
  if (!isFinite(n)) return 0;
  return ((Math.round(n / 90) * 90) % 360 + 360) % 360;
}

// Campos da TV que mudam o que aparece na tela (last_seen e so o aviso de online).
const TV_RELEVANT = ['code', 'name', 'orientation', 'rotation', 'playlist_id'];
// 'true' quando uma alteracao vinda do banco muda o que a TV mostra na tela.
export function tvChanged(next: any, cur: any): boolean {
  return TV_RELEVANT.some((k) => String(next?.[k] ?? '') !== String(cur?.[k] ?? ''));
}
// Assinatura de um parceiro ignorando a contagem de exibicoes.
export function partnerSig(p: any): string {
  if (!p) return '';
  const { views, created_at, ...rest } = p;
  return sig(rest);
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
  // erro da cena atual (video indisponivel, cena quebrada): aparece no centro
  const [sceneErr, setSceneErr] = useState<{ key: string; msg: string } | null>(null);
  // YouTube aguardando um toque (inicio automatico bloqueado): mantem os comandos visiveis
  const [blocked, setBlocked] = useState(false);
  // 'attempt' remonta a cena ao repetir ou retentar; 'notice' e um aviso curto na tela
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  // erro de leitura do Supabase (mostrado na tela em vez de ficar carregando)
  const [loadErr, setLoadErr] = useState('');

  const advancingRef = useRef(false);
  const tvRef = useRef<Tv | null>(null);
  const partnersRef = useRef<Partner[]>([]);
  const sigs = useRef<Record<string, string>>({});
  const loadingRef = useRef(false);
  const pendingRef = useRef<'none' | 'light' | 'full'>('none');
  const failUntilRef = useRef(0);
  const wakeRef = useRef<() => void>(() => { /* ainda nao pronto */ });

  tvRef.current = tv;
  partnersRef.current = partners;
  const pid = tv?.playlist_id || null;

  // O Supabase e a fonte da verdade de orientacao e rotacao da tela: nenhuma
  // versao salva no navegador e usada. Ao abrir, apaga sobras de versoes antigas.
  useEffect(() => {
    try { localStorage.removeItem('negrets_rot_' + code); } catch { /* segue */ }
    try { sessionStorage.removeItem('negrets_ori_' + code); } catch { /* segue */ }
  }, [code]);

  // Ao abrir, mostra na hora a ultima configuracao conhecida (sem esperar a
  // rede). Ela e substituida pela leitura do banco assim que a resposta chega.
  useEffect(() => {
    const c = readCache(code);
    if (c && c.tv) {
      setTv(c.tv); setPlaylist(c.playlist || null); setScenes(c.scenes || []); setTickers(c.tickers || []); setPartners(c.partners || []);
      sigs.current = { tv: sig(c.tv), playlist: sig(c.playlist || null), scenes: sig(c.scenes || []), tickers: sig(c.tickers || []), partners: sig(c.partners || []) };
      setReady(true); setUsingCache(true);
    }
  }, [code]);

  // Aplica um valor no estado somente se for diferente do que ja esta na tela.
  const apply = useCallback((key: string, value: any, setter: (v: any) => void) => {
    const s = sig(value);
    if (sigs.current[key] === s) return;
    sigs.current[key] = s;
    setter(value);
  }, []);

  // Leitura sem cache (?t=timestamp + no-store), sempre nova do Supabase.
  // full=true le tudo; a leitura rapida pega so TV e playlist (girar e zonas).
  const load = useCallback(async (full: boolean) => {
    if (loadingRef.current) {
      pendingRef.current = full || pendingRef.current === 'full' ? 'full' : 'light';
      return;
    }
    loadingRef.current = true;
    try {
      const pidNow = (tvRef.current as any)?.playlist_id || null;
      const tvArr = await restGet('tvs', { code: `eq.${code}`, select: '*' });
      const t = (tvArr[0] || null) as Tv | null;
      if (!t) {
        if (!tvRef.current) setNotFound(true);
        return;
      }
      setNotFound(false); setUsingCache(false); setReady(true); setLoadErr('');
      const { last_seen, ...rest } = t as any;
      void last_seen;
      const pidNew = (t as any).playlist_id || null;
      const playlistChanged = pidNew !== pidNow;
      apply('tv', rest, (v) => setTv(v as Tv));
      if (pidNew) {
        const plArr = await restGet('playlists', { id: `eq.${pidNew}`, select: '*' });
        apply('playlist', plArr[0] || null, (v) => setPlaylist(v));
      } else {
        apply('playlist', null, (v) => setPlaylist(v));
      }
      const needFull = full || playlistChanged || sigs.current.scenes === undefined || sigs.current.tickers === undefined || sigs.current.partners === undefined;
      if (needFull) {
        let sc: any[] = [], tk: any[] = [], pt: any[] = [];
        if (pidNew) {
          const uidOwner = (t as any).user_id;
          [sc, tk, pt] = await Promise.all([
            restGet('scenes', { playlist_id: `eq.${pidNew}`, order: 'position.asc', select: '*' }),
            restGet('tickers', { playlist_id: `eq.${pidNew}`, select: '*' }),
            uidOwner ? restGet('partners', { user_id: `eq.${uidOwner}`, order: 'created_at.asc', select: '*' }) : Promise.resolve<any[]>([])
          ]);
        }
        const scenesList = (sc as Scene[]).filter((s) => s.active);
        const tickersList = (tk as Ticker[]).filter((x) => x.active);
        const partnersList = ((pt as Partner[]) || []).filter((p) => p.active).sort((a, b) => PRIO_RANK[a.priority] - PRIO_RANK[b.priority]);
        apply('scenes', scenesList, (v) => setScenes(v as Scene[]));
        apply('tickers', tickersList, (v) => setTickers(v as Ticker[]));
        apply('partners', partnersList, (v) => setPartners(v as Partner[]));
      }
      // cache local: so serve de reserva quando o Supabase nao responde
      writeCache(code, {
        tv: t,
        playlist: fromSig(sigs.current.playlist, null),
        scenes: fromSig(sigs.current.scenes, []),
        tickers: fromSig(sigs.current.tickers, []),
        partners: fromSig(sigs.current.partners, [])
      });
    } catch (e: any) {
      const msg: string = (e && e.message) || String(e);
      console.error('[TV] Supabase falhou, usando cache local:', msg);
      const c = readCache(code);
      if (c && c.tv) {
        setTv(c.tv); setPlaylist(c.playlist); setScenes(c.scenes || []); setTickers(c.tickers || []); setPartners(c.partners || []);
        sigs.current = { tv: sig(c.tv), playlist: sig(c.playlist || null), scenes: sig(c.scenes || []), tickers: sig(c.tickers || []), partners: sig(c.partners || []) };
        setUsingCache(true); setReady(true); setNotFound(false);
      } else {
        // sem cache e sem resposta: mostra o motivo na tela (nunca fica so girando)
        setLoadErr(msg);
      }
      failUntilRef.current = Date.now() + RETRY_MS; // tenta de novo em 10s
    } finally {
      loadingRef.current = false;
      const pending = pendingRef.current;
      pendingRef.current = 'none';
      if (pending !== 'none') setTimeout(() => { load(pending === 'full'); }, 200);
    }
  }, [code, apply]);

  const scheduleLoad = useCallback((full: boolean) => {
    if (Date.now() < failUntilRef.current) return;
    load(full);
  }, [load]);

  // carga inicial + leitura rapida a cada 4s (girar e zonas em ate 5s) + completa a cada 60s
  useEffect(() => {
    let alive = true;
    scheduleLoad(true);
    const light = setInterval(() => { if (alive) scheduleLoad(false); }, POLL_LIGHT_MS);
    const full = setInterval(() => { if (alive) scheduleLoad(true); }, POLL_FULL_MS);
    return () => { alive = false; clearInterval(light); clearInterval(full); };
  }, [code, scheduleLoad]);

  // aviso de online a cada 20s (fora da leitura de dados: nao gera leituras em loop)
  useEffect(() => {
    const beat = async () => {
      try {
        await supabase.from('tvs').update({ last_seen: new Date().toISOString() }).eq('code', code);
      } catch { /* segue */ }
    };
    beat();
    const iv = setInterval(beat, HEARTBEAT_MS);
    return () => clearInterval(iv);
  }, [code]);

  // realtime: atualizacoes do painel chegam sem recarregar. Eventos que so
  // mudam last_seen (aviso de online) ou views (contagem de parceiros) sao
  // ignorados para nao gerar leituras sem parar.
  useEffect(() => {
    if (!tv?.id || !pid) return;
    const uidOwner = (tv as any).user_id;
    const ch = supabase.channel('tv-' + code)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scenes', filter: `playlist_id=eq.${pid}` }, () => { scheduleLoad(true); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickers', filter: `playlist_id=eq.${pid}` }, () => { scheduleLoad(true); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'playlists', filter: `id=eq.${pid}` }, () => { scheduleLoad(true); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tvs', filter: `id=eq.${tv.id}` }, (p: any) => {
        if (p?.eventType === 'UPDATE' && !tvChanged(p.new, tvRef.current)) return; // so o aviso de online mudou
        scheduleLoad(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'partners', filter: uidOwner ? `user_id=eq.${uidOwner}` : undefined }, (p: any) => {
        if (p?.eventType === 'UPDATE') {
          const cur = partnersRef.current.find((x) => x.id === p.new?.id);
          if (cur && partnerSig(cur) === partnerSig(p.new)) return; // so a contagem de exibicoes mudou
        }
        scheduleLoad(true);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [tv?.id, pid, code, scheduleLoad]);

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
  // cenas de YouTube ficam MONTADAS o tempo todo (escondidas quando outra cena
  // toca): na volta do loop o MESMO player recomeca com seekTo + play, sem ser
  // recriado e sem mostrar tela de play
  const ytScenes = useMemo(() => scenes.filter((s) => s.type === 'youtube'), [scenes]);
  const queueRef = useRef<QueueItem[]>(queue);
  queueRef.current = queue;

  useEffect(() => { setIdx((i) => Math.min(i, Math.max(0, queue.length - 1))); }, [queue.length]);

  const current = queue[Math.min(idx, queue.length - 1)];
  const currentKey = current ? (current.kind === 'scene' ? 's:' + current.scene.id : 'p:' + current.partner.id) : '';
  const currentKeyRef = useRef(currentKey);
  currentKeyRef.current = currentKey;

  function countView(p: Partner) {
    (async () => {
      try {
        const { data } = await supabase.from('partners').select('views').eq('id', p.id).maybeSingle();
        if (data) await supabase.from('partners').update({ views: (data.views || 0) + 1 }).eq('id', p.id);
      } catch { /* segue */ }
    })();
  }

  // avanca para o proximo item (ou volta ao primeiro): a playlist repete em loop
  const advance = useCallback(() => {
    const q = queueRef.current;
    if (!q.length || advancingRef.current) return;
    advancingRef.current = true;
    setLeaving(true);
    setTimeout(() => {
      setLeaving(false);
      advancingRef.current = false;
      setSceneErr(null);
      setBlocked(false);
      if (q.length === 1) {
        setAttempt((a) => a + 1); // playlist de uma cena so: reinicia a propria cena
      } else {
        setIdx((i) => {
          const next = i + 1;
          const item = q[next];
          if (item && item.kind === 'partner') countView(item.partner);
          return next >= q.length ? 0 : next;
        });
      }
    }, 400);
  }, []);

  function goPrev() {
    const q = queueRef.current;
    if (!q.length) return;
    advancingRef.current = false;
    setLeaving(false);
    setSceneErr(null);
    setBlocked(false);
    if (q.length === 1) { setAttempt((a) => a + 1); return; }
    setIdx((i) => (i - 1 + q.length) % q.length);
  }

  function goNext() {
    setPaused(false);
    advancingRef.current = false;
    advance();
  }

  // erro da cena atual: varias cenas -> pula; cena unica -> mostra e tenta de novo
  const onSceneFail = useCallback((msg: string) => {
    setSceneErr({ key: currentKeyRef.current, msg });
  }, []);
  useEffect(() => {
    if (!sceneErr) return;
    const only = queue.length <= 1;
    const t = setTimeout(() => {
      if (only) { setSceneErr(null); setAttempt((a) => a + 1); }
      else advance();
    }, only ? ERROR_RETRY_MS : ERROR_SKIP_MS);
    return () => clearTimeout(t);
  }, [sceneErr, queue.length, advance]);

  // timer da cena: duracao 0 (video ate o fim) nunca cria timer
  const currentDur = current ? current.dur : 0;
  useEffect(() => {
    if (!currentKey || currentDur <= 0 || paused) return;
    const t = setTimeout(advance, currentDur * 1000);
    return () => clearTimeout(t);
  }, [currentKey, currentDur, attempt, paused, advance]);

  // cursor e botoes somem apos 3s parados (mouse, toque ou controle)
  const controlsVisible = !idleCursor || blocked;
  useEffect(() => {
    let t: any;
    const reset = () => { setIdleCursor(false); clearTimeout(t); t = setTimeout(() => setIdleCursor(true), 3000); };
    wakeRef.current = reset;
    ['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, reset));
    reset();
    return () => {
      wakeRef.current = () => { /* desmontado */ };
      ['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach((ev) => window.removeEventListener(ev, reset));
      clearTimeout(t);
    };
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
        <div className="code">{code}</div>
        {loadErr ? (
          <>
            <p>Não foi possível ler a configuração desta TV.</p>
            <p className="tv-load-err">{loadErr}</p>
            <p>Tentando de novo sozinho. Se continuar, confirme que o código {code} está cadastrado no painel.</p>
          </>
        ) : (
          <div className="spin" />
        )}
      </div>
    );
  }

  if (!pid) {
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

  // Orientacao e rotacao vem SOMENTE do banco (Supabase e a fonte da verdade).
  const orientation: 'landscape' | 'portrait' = tv?.orientation === 'portrait' ? 'portrait' : 'landscape';
  const rotation = normRotation(tv?.rotation);
  const totem = orientation === 'portrait';
  const activeTickers = tickers.filter((t) => t.active);
  const sceneToRender: Scene | null = current && current.kind === 'scene' ? current.scene : null;
  const sideL: PlaylistSide = (playlist as any)?.side_left || (tv as any)?.side_left || {};
  const sideR: PlaylistSide = (playlist as any)?.side_right || (tv as any)?.side_right || {};
  const sideLOn = !!sideL.enabled && (sideL.type || 'none') !== 'none';
  const sideROn = !!sideR.enabled && (sideR.type || 'none') !== 'none';
  const landscape = orientation === 'landscape';
  const weatherCfg: SceneConfig | undefined = scenes.find((s) => s.type === 'weather')?.config;
  // item unico de video (youtube/mp4) repete sozinho para sempre
  const singleVideoLoop = queue.length === 1 && current.kind === 'scene' &&
    (current.scene.type === 'video' || (current.scene.type === 'youtube' && current.scene.config.play_full !== false));
  const showErr = !!sceneErr && sceneErr.key === currentKey;
  const errOnly = queue.length <= 1;

  // alterna Deitado (horizontal, 0) e Totem (vertical, 90): os dois campos sao
  // gravados JUNTOS, numa unica gravacao. Nunca 180.
  async function toggleRotate() {
    const next = totem ? { orientation: 'landscape', rotation: 0 } : { orientation: 'portrait', rotation: 90 };
    setNotice('');
    try {
      const { error } = await supabase.from('tvs').update(next).eq('code', code);
      if (error) {
        const why = String(error.code) === '42501' ? ' Rode o arquivo sql/supabase_migration.sql no Supabase (uma vez).' : ' ' + error.message;
        setNotice('Não foi possível girar a tela.' + why);
      } else {
        failUntilRef.current = 0;
        scheduleLoad(false); // a tela obedece ao valor gravado no banco
      }
    } catch (e: any) {
      setNotice('Não foi possível girar a tela: ' + (e?.message || 'sem conexão'));
    }
    setTimeout(() => setNotice(''), 8000);
  }

  // palco fisico: em 90/270 troca largura e altura para cobrir a tela inteira
  const stageStyle: React.CSSProperties = rotation === 90 || rotation === 270
    ? { width: '100vh', height: '100vw', left: '50%', top: '50%', transform: `translate(-50%, -50%) rotate(${rotation}deg)` }
    : rotation === 180
      ? { width: '100%', height: '100%', left: 0, top: 0, transform: 'rotate(180deg)' }
      : { width: '100%', height: '100%', left: 0, top: 0, transform: 'none' };

  const centerStyle: React.CSSProperties = landscape
    ? { left: sideLOn ? '20%' : '0', right: sideROn ? '20%' : '0', top: 0, bottom: 0 }
    : { left: 0, right: 0, top: sideLOn ? '14%' : '0', bottom: sideROn ? '14%' : '0' };

  return (
    <div className={'tv-root' + (controlsVisible ? '' : ' tv-hidden-cursor')} data-orientation={orientation}>
      <div className="tv-stage" style={{ position: 'absolute', ...stageStyle }}>
        <div className="tv-center" style={{ position: 'absolute', zIndex: 1, ...centerStyle }}>
          {/* players de YouTube montados o tempo todo: so a cena atual aparece;
              na volta do loop o mesmo player recomeca com seekTo + play */}
          {ytScenes.map((s) => {
            const isActive = !!sceneToRender && sceneToRender.id === s.id;
            return (
              <div key={s.id} className={isActive ? animClass(s.config, leaving) : ''} style={{ position: 'absolute', inset: 0, display: isActive ? undefined : 'none' }}>
                <ErrorBoundary onError={() => { if (isActive) onSceneFail('Esta cena não pôde ser exibida. Verifique a configuração dela no painel.'); }}>
                  <SceneView
                    scene={s}
                    orientation={orientation}
                    scenes={scenes}
                    onEnded={advance}
                    onFail={onSceneFail}
                    onBlocked={setBlocked}
                    active={isActive}
                    attempt={attempt}
                    tickers={activeTickers}
                    loop={singleVideoLoop}
                    paused={paused}
                  />
                </ErrorBoundary>
              </div>
            );
          })}
          {sceneToRender && sceneToRender.type !== 'youtube' && (
            <div key={sceneToRender.id + ':' + attempt} className={animClass(sceneToRender.config, leaving)} style={{ position: 'absolute', inset: 0 }}>
              <ErrorBoundary onError={() => onSceneFail('Esta cena não pôde ser exibida. Verifique a configuração dela no painel.')}>
                <SceneView
                  scene={sceneToRender}
                  orientation={orientation}
                  scenes={scenes}
                  onEnded={advance}
                  onFail={onSceneFail}
                  onBlocked={setBlocked}
                  tickers={activeTickers}
                  loop={singleVideoLoop}
                  paused={paused}
                />
              </ErrorBoundary>
            </div>
          )}
          {current && current.kind === 'partner' && (
            <div key={'p-' + current.partner.id} className={animClass({}, leaving)} style={{ position: 'absolute', inset: 0 }}>
              <ErrorBoundary onError={advance}>
                <PartnerSlide partner={current.partner} />
              </ErrorBoundary>
            </div>
          )}
          {queue.length === 0 && (
            <div className="tv-empty">
              <div className="tv-empty-title">NEGRET'S INDOOR</div>
              <div>Playlist sem cenas ativas. Ative uma cena no painel para começar.</div>
            </div>
          )}
          {showErr && (
            <div className="tv-scene-error">
              <div className="tv-err-title">Não foi possível exibir esta cena</div>
              <div className="tv-err-msg">{sceneErr!.msg}</div>
              <div className="tv-err-hint">{errOnly ? 'Tentando de novo em instantes.' : 'Passando para a próxima cena.'}</div>
            </div>
          )}
        </div>

        {sideLOn && (
          <div className="tv-side tv-side-left" style={{ zIndex: 3 }}>
            <SideLayer side={sideL} weatherCfg={weatherCfg} orientation={orientation} />
          </div>
        )}
        {sideROn && (
          <div className="tv-side tv-side-right" style={{ zIndex: 3 }}>
            <SideLayer side={sideR} weatherCfg={weatherCfg} orientation={orientation} />
          </div>
        )}

        {activeTickers.map((t) => <TickerView key={t.id} ticker={t} playlistId={pid!} />)}
      </div>

      {/* sensor transparente: com os botoes escondidos, qualquer movimento do
          mouse (inclusive sobre o video) acorda os botoes */}
      <div className={'tv-sensor' + (controlsVisible ? ' off' : '')} />

      <div className="tv-commands" style={{ opacity: controlsVisible ? 1 : 0, pointerEvents: controlsVisible ? 'auto' : 'none' }}>
        <button title="Tela cheia" onClick={(ev) => {
          ev.stopPropagation();
          try {
            if (document.fullscreenElement) document.exitFullscreen();
            else document.documentElement.requestFullscreen();
          } catch { /* segue */ }
        }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" /></svg>
        </button>
        <button title={totem ? 'Girar tela: passar para Deitado (horizontal)' : 'Girar tela: passar para Totem (vertical)'} onClick={(ev) => { ev.stopPropagation(); toggleRotate(); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>
        </button>
        <button title="Anterior" onClick={(ev) => { ev.stopPropagation(); setPaused(false); goPrev(); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zM20 6l-10 6 10 6z" /></svg>
        </button>
        <button title={paused ? 'Tocar' : 'Pausar'} onClick={(ev) => { ev.stopPropagation(); setPaused(!paused); wakeRef.current(); }}>
          {paused
            ? <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
            : <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>}
        </button>
        <button title="Próximo" onClick={(ev) => { ev.stopPropagation(); goNext(); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM4 6l10 6-10 6z" /></svg>
        </button>
      </div>

      {notice && <div className="tv-notice">{notice}</div>}

      <div className="tv-hint" style={{ opacity: controlsVisible ? 0.9 : 0, transition: 'opacity 1s' }}>
        {usingCache ? 'Sem conexão com o painel: mostrando a última configuração recebida' : 'Toque na tela para entrar em tela cheia'}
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
// e quem avanca e o fim real do video (onEnded) — nenhum timer. Desligado, o
// tempo configurado na cena governa. duration_sec 0 nunca vira timer.
// MP4: duracao configurada menor que o video vence; maior ou em branco usa a
// duracao real do arquivo; sem prazo conhecido, espera o fim.
export function sceneDuration(s: Scene): number {
  const cfg = s.config || {};
  const conf = s.duration_sec || 0;
  if (s.type === 'youtube') {
    const playFull = cfg.play_full !== false;
    if (playFull) return 0; // video completo: avanca no fim real (onEnded)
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
