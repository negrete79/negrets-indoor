import { useEffect, useRef, useState } from 'react';
import { SceneConfig } from '../../lib/types';
import { loadYT } from '../../lib/youtube';

// Regras do YouTube na TV:
// - toca sozinho e com mudo (autoplay=1 + mute=1), sem os controles do YouTube;
// - quem avanca e o FIM REAL do video (onEnded / duracao lida do player): nenhum
//   timer fixo encerra um video tocando, e duration_sec 0 nunca vira timer;
// - getDuration() == 0 (ainda carregando) ou duracao crescendo (transmissao ao
//   vivo): espera, sem tempo padrao;
// - loop=true: o video repete sozinho (loop do YouTube + recomecar no onEnded);
// - video indisponivel, privado ou sem incorporacao: avisa a TV, que pula a
//   cena ou mostra o erro;
// - inicio automatico bloqueado pelo navegador da TV (alguns bloqueiam mesmo
//   com mudo): tenta de novo sem parar, e libera o toque em QUALQUER lugar da
//   tela (ou qualquer tecla do controle) para comecar. Se o toque de fora nao
//   funcionar, entrega o proprio botao de play do YouTube para o toque valer
//   dentro do player;
// - erro 5 do player (falha do proprio YouTube em navegadores de TV/Android,
//   que derruba o video depois de alguns segundos): a TV recria o player na
//   hora e continua de onde parou, sem mostrar erro.

const YT_ERRORS: Record<number, string> = {
  2: 'ID do vídeo inválido. Confira o link no painel.',
  5: 'O player do YouTube falhou neste navegador. A TV vai tentar de novo.',
  100: 'Vídeo não encontrado ou removido do YouTube. Confira o link no painel.',
  101: 'Este vídeo não permite ser incorporado (o dono bloqueou). Escolha outro vídeo.',
  150: 'Este vídeo não permite ser incorporado (o dono bloqueou). Escolha outro vídeo.',
  153: 'Vídeo privado. Confira o link no painel.'
};

const BLOCKED_MSG = 'O navegador bloqueou o início automático. Toque na tela para tocar o vídeo.';
const MANUAL_MSG = 'Toque no botão de play do YouTube no meio da tela.';
const RESUME_MSG = 'Retomando o vídeo...';
const MAX_RECOVERIES = 600; // recuperacoes seguidas (um video longo pode precisar de varias)
const MAX_COLD_TRIES = 5; // tentativas quando o video nem chega a comecar
const STABLE_SEC = 12; // tocando por este tempo depois de recomecar = estabilizou
const RETRY_PLAY_MS = 2500; // tenta tocar de novo enquanto estiver bloqueado
const MANUAL_AFTER_MS = 1200; // toque que nao comecou o video -> modo manual

export default function YouTubeView({ cfg, onEnded, onFail, onBlocked, loop, paused }: {
  cfg: SceneConfig; onEnded: () => void; onFail?: (msg: string) => void; onBlocked?: (b: boolean) => void;
  loop?: boolean; paused?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const [needPlay, setNeedPlay] = useState(false);
  const [manual, setManual] = useState(false); // modo manual: botao de play do proprio YouTube
  const [resuming, setResuming] = useState(false);
  // 'gen' muda para recriar o player (novo documento de iframe) sem trocar de cena
  const [gen, setGen] = useState(0);
  const endedRef = useRef(false);
  const loopRef = useRef(!!loop);
  const pausedRef = useRef(paused);
  const onEndedRef = useRef(onEnded);
  const onFailRef = useRef(onFail);
  const onBlockedRef = useRef(onBlocked);
  // 'played' = o player atual ja comecou a tocar de fato
  const playedRef = useRef(false);
  // ultima posicao lida do video e onde recomecar apos um erro do player
  const posRef = useRef(0);
  const resumeRef = useRef<number | null>(null);
  const recoveriesRef = useRef(0);
  loopRef.current = !!loop;
  pausedRef.current = paused;
  onEndedRef.current = onEnded;
  onFailRef.current = onFail;
  onBlockedRef.current = onBlocked;

  const vid = cfg.video_id;

  // Tenta tocar agora. Se o toque do usuario nao iniciar o video em poucos
  // instantes (alguns navegadores de TV so aceitam o toque DENTRO do player),
  // passa para o modo manual: o proprio YouTube mostra o botao de play.
  function tryStart(fromUser: boolean) {
    try {
      if (!(cfg.mute ?? true)) playerRef.current?.unMute?.();
      playerRef.current?.playVideo?.();
    } catch { /* segue */ }
    if (!fromUser) return;
    setTimeout(() => { if (!playedRef.current) setManual(true); }, MANUAL_AFTER_MS);
  }

  // pausar/retomar pelo controle da TV
  useEffect(() => {
    try {
      const p = playerRef.current;
      if (!p) return;
      if (paused) p.pauseVideo?.();
      else p.playVideo?.();
    } catch { /* segue */ }
  }, [paused]);

  // Bloqueado: qualquer tecla do controle comeca o video
  useEffect(() => {
    if (!needPlay || manual) return;
    const go = () => tryStart(true);
    window.addEventListener('keydown', go);
    return () => window.removeEventListener('keydown', go);
  }, [needPlay, manual]);

  // O player so e recriado quando muda o video, o trecho configurado, o modo
  // manual ou quando ele proprio falha (gen). 'loop' fica fora das dependencias:
  // se a playlist mudar enquanto o video toca, ele continua (o loop e lido por loopRef).
  useEffect(() => {
    if (!vid) {
      onFailRef.current?.('Cena sem vídeo: configure o link do YouTube no painel.');
      return;
    }
    let alive = true;
    let watch: any = null;
    const timers: any[] = [];
    let lastD = -1; // duracao lida na rodada anterior (ao vivo ela cresce)
    let stableD = 0; // duracao estavel = video comum
    let playedThisRun = false;
    let stableAt = 0; // quando este player comecou a tocar (para saber se estabilizou)
    endedRef.current = false;
    playedRef.current = false;
    setNeedPlay(false);

    const baseStart = Math.max(0, cfg.start || 0);
    // recomeca de onde o player falhou (um pouco antes), ou do inicio configurado
    const start = resumeRef.current !== null ? Math.max(baseStart, resumeRef.current) : baseStart;
    resumeRef.current = null;
    const end = Math.max(0, cfg.end || 0);
    posRef.current = start;

    // div novo a cada montagem: a API do YouTube substitui o elemento por um iframe
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    hostRef.current?.appendChild(host);

    const setBlocked = (b: boolean) => { setNeedPlay(b); onBlockedRef.current?.(b); };
    const finish = () => {
      if (!alive || endedRef.current) return;
      endedRef.current = true;
      onEndedRef.current();
    };
    const fail = (msg: string) => {
      if (!alive || endedRef.current) return;
      endedRef.current = true;
      setResuming(false);
      onFailRef.current?.(msg);
    };
    // Erro 5 = falha do player do YouTube (nao do video). Recria o player e
    // continua de onde parou; so desiste depois de muitas tentativas seguidas.
    const recover = (code: number): boolean => {
      if (code !== 5) return false;
      const cold = !playedThisRun; // nem comecou a tocar nesta tentativa
      if (recoveriesRef.current >= MAX_RECOVERIES) return false;
      if (cold && recoveriesRef.current >= MAX_COLD_TRIES) return false;
      const playedFor = posRef.current - start;
      resumeRef.current = playedThisRun && playedFor > 2 ? posRef.current - 1 : baseStart;
      recoveriesRef.current += 1;
      setResuming(true);
      setGen((g) => g + 1);
      return true;
    };

    loadYT().then((YT) => {
      if (!alive) return;
      const ST = (window as any).YT?.PlayerState || {};
      const origin = /^https?:/i.test(window.location.protocol) ? window.location.origin : undefined;
      playerRef.current = new YT.Player(host, {
        videoId: vid,
        playerVars: {
          autoplay: 1,
          mute: (cfg.mute ?? true) ? 1 : 0,
          // modo manual: controles do YouTube ligados, para o toque valer dentro do player
          controls: manual ? 1 : 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          fs: 0,
          playsinline: 1,
          ...(origin ? { origin } : {}),
          start,
          loop: loopRef.current ? 1 : 0,
          playlist: loopRef.current ? vid : undefined
        },
        events: {
          onReady: (e: any) => {
            if (!alive) return; // player ja substituido
            try {
              if (cfg.mute ?? true) e.target.mute();
              e.target.seekTo(start, true);
              if (!pausedRef.current) e.target.playVideo();
            } catch { /* segue */ }
            // rede de seguranca com a duracao REAL do player (sem timer fixo)
            watch = setInterval(() => {
              try {
                const p = playerRef.current;
                if (!p?.getCurrentTime) return;
                const t = p.getCurrentTime();
                const st = p.getPlayerState();
                const d = p.getDuration() || 0;
                if (d > 0 && d === lastD) stableD = d;
                lastD = d;
                if (st === ST.PLAYING) {
                  playedThisRun = true;
                  playedRef.current = true;
                  posRef.current = t;
                  if (!stableAt) stableAt = Date.now();
                  if (Date.now() - stableAt > STABLE_SEC * 1000) recoveriesRef.current = 0; // estabilizou
                  setBlocked(false);
                  setResuming(false);
                  if (stableD > 0 && t >= stableD - 0.6) {
                    if (loopRef.current) { try { p.seekTo(baseStart, true); } catch { /* segue */ } }
                    else finish();
                  }
                  if (end > baseStart && t >= end) finish();
                }
              } catch { /* segue */ }
            }, 700);
          },
          onStateChange: (e: any) => {
            const YST = (window as any).YT?.PlayerState || {};
            if (e.data === YST.PLAYING) {
              playedThisRun = true;
              playedRef.current = true;
              setBlocked(false);
              setResuming(false);
            }
            if (e.data === YST.ENDED) {
              if (loopRef.current) {
                try { e.target.seekTo(baseStart || 0, true); e.target.playVideo(); } catch { /* segue */ }
              } else finish();
            }
          },
          // video privado / removido / sem incorporacao: avisa a TV.
          // Erro 5 (falha do player): tenta continuar antes de desistir.
          onError: (e: any) => {
            const code = Number(e?.data);
            if (recover(code)) return;
            fail(YT_ERRORS[code] || 'O YouTube não pôde exibir este vídeo. Confira o link no painel.');
          }
        }
      });
      // inicio automatico bloqueado: 5s sem tocar mostra o aviso e passa a
      // tentar tocar de novo a cada 2,5s (alguns navegadores liberam depois
      // de qualquer interacao na pagina). Nada disto encerra um video tocando.
      timers.push(setTimeout(() => {
        if (!alive || playedThisRun) return;
        setBlocked(true);
        const iv = setInterval(() => {
          if (!alive || playedThisRun) { clearInterval(iv); return; }
          try { playerRef.current?.playVideo?.(); } catch { /* segue */ }
        }, RETRY_PLAY_MS);
        timers.push(iv);
      }, 5000));
    }).catch((err: any) => fail('Não foi possível carregar o YouTube. Verifique a conexão da TV.' + (err?.message ? ' (' + err.message + ')' : '')));

    return () => {
      alive = false;
      timers.forEach((t) => { clearInterval(t); clearTimeout(t); });
      if (watch) clearInterval(watch);
      try { playerRef.current?.destroy?.(); } catch { /* segue */ }
      playerRef.current = null;
      try { host.remove(); } catch { /* segue */ }
    };
  }, [vid, cfg.start, cfg.end, cfg.mute, manual, gen]);

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      {!manual && needPlay && (
        // camada invisível sobre o video: o toque em QUALQUER lugar da tela comeca
        <div
          className="yt-tap-layer"
          onClick={(ev) => { ev.stopPropagation(); tryStart(true); }}
          onTouchStart={(ev) => { ev.stopPropagation(); tryStart(true); }}
          onMouseDown={(ev) => { ev.stopPropagation(); tryStart(true); }}
        />
      )}
      {!manual && needPlay && (
        <button
          className="yt-play-btn"
          title="Tocar vídeo"
          onClick={(ev) => { ev.stopPropagation(); tryStart(true); }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z" /></svg>
        </button>
      )}
      {!manual && needPlay && <div className="yt-play-msg">{BLOCKED_MSG}</div>}
      {manual && needPlay && <div className="yt-play-msg">{MANUAL_MSG}</div>}
      {resuming && !needPlay && <div className="yt-play-msg">{RESUME_MSG}</div>}
    </div>
  );
}
