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
// - inicio automatico bloqueado pelo navegador: botao proprio pequeno e
//   redondo no centro, com um aviso curto.

const YT_ERRORS: Record<number, string> = {
  2: 'ID do vídeo inválido. Confira o link no painel.',
  5: 'O vídeo não pode ser exibido no player. Confira o link no painel.',
  100: 'Vídeo não encontrado ou removido do YouTube. Confira o link no painel.',
  101: 'Este vídeo não permite ser incorporado (o dono bloqueou). Escolha outro vídeo.',
  150: 'Este vídeo não permite ser incorporado (o dono bloqueou). Escolha outro vídeo.',
  153: 'Vídeo privado. Confira o link no painel.'
};

const BLOCKED_MSG = 'O navegador bloqueou o início automático. Toque no botão verde para tocar o vídeo.';

export default function YouTubeView({ cfg, onEnded, onFail, onBlocked, loop, paused }: {
  cfg: SceneConfig; onEnded: () => void; onFail?: (msg: string) => void; onBlocked?: (b: boolean) => void;
  loop?: boolean; paused?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const [needPlay, setNeedPlay] = useState(false);
  const endedRef = useRef(false);
  const everPlayedRef = useRef(false);
  const loopRef = useRef(!!loop);
  const pausedRef = useRef(paused);
  const onEndedRef = useRef(onEnded);
  const onFailRef = useRef(onFail);
  const onBlockedRef = useRef(onBlocked);
  loopRef.current = !!loop;
  pausedRef.current = paused;
  onEndedRef.current = onEnded;
  onFailRef.current = onFail;
  onBlockedRef.current = onBlocked;

  const vid = cfg.video_id;

  // pausar/retomar pelo controle da TV
  useEffect(() => {
    try {
      const p = playerRef.current;
      if (!p) return;
      if (paused) p.pauseVideo?.();
      else p.playVideo?.();
    } catch { /* segue */ }
  }, [paused]);

  // O player so e recriado quando muda o video ou o trecho configurado. 'loop'
  // fica fora das dependencias: se a playlist mudar enquanto o video toca, ele
  // continua (o loop e lido por loopRef, sem recriar o player).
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
    endedRef.current = false;
    everPlayedRef.current = false;
    setNeedPlay(false);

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
      onFailRef.current?.(msg);
    };

    loadYT().then((YT) => {
      if (!alive) return;
      const ST = (window as any).YT?.PlayerState || {};
      const start = Math.max(0, cfg.start || 0);
      const end = Math.max(0, cfg.end || 0);
      playerRef.current = new YT.Player(host, {
        videoId: vid,
        playerVars: {
          autoplay: 1,
          mute: (cfg.mute ?? true) ? 1 : 0,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          fs: 0,
          playsinline: 1,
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
                  everPlayedRef.current = true;
                  setBlocked(false);
                  if (stableD > 0 && t >= stableD - 0.6) {
                    if (loopRef.current) { try { p.seekTo(start || 0, true); } catch { /* segue */ } }
                    else finish();
                  }
                  if (end > start && t >= end) finish();
                }
              } catch { /* segue */ }
            }, 700);
          },
          onStateChange: (e: any) => {
            const YST = (window as any).YT?.PlayerState || {};
            if (e.data === YST.PLAYING) {
              everPlayedRef.current = true;
              setBlocked(false);
            }
            if (e.data === YST.ENDED) {
              if (loopRef.current) {
                try { e.target.seekTo(start || 0, true); e.target.playVideo(); } catch { /* segue */ }
              } else finish();
            }
          },
          // video privado / removido / sem incorporacao: avisa a TV
          onError: (e: any) => fail(YT_ERRORS[e?.data] || 'O YouTube não pôde exibir este vídeo. Confira o link no painel.')
        }
      });
      // inicio automatico bloqueado: 5s sem tocar mostra o botao proprio.
      // Nenhum destes temporizadores encerra um video que esteja tocando.
      timers.push(setTimeout(() => { if (alive && !everPlayedRef.current) setBlocked(true); }, 5000));
    }).catch((err: any) => fail('Não foi possível carregar o YouTube. Verifique a conexão da TV.' + (err?.message ? ' (' + err.message + ')' : '')));

    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      if (watch) clearInterval(watch);
      try { playerRef.current?.destroy?.(); } catch { /* segue */ }
      playerRef.current = null;
      try { host.remove(); } catch { /* segue */ }
    };
  }, [vid, cfg.start, cfg.end, cfg.mute]);

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      {needPlay && (
        <button
          className="yt-play-btn"
          title="Tocar vídeo"
          onClick={(ev) => {
            ev.stopPropagation();
            try {
              if (!(cfg.mute ?? true)) playerRef.current?.unMute?.();
              playerRef.current?.playVideo?.();
            } catch { /* segue */ }
          }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z" /></svg>
        </button>
      )}
      {needPlay && <div className="yt-play-msg">{BLOCKED_MSG}</div>}
    </div>
  );
}
