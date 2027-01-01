import { useEffect, useRef, useState } from 'react';
import { SceneConfig } from '../../lib/types';
import { loadYT } from '../../lib/youtube';

const YT_ERRORS: Record<number, string> = {
  2: 'ID do vídeo inválido. Confira o link no painel.',
  100: 'Vídeo não encontrado ou removido do YouTube. Confira o link no painel.',
  101: 'Este vídeo não permite ser incorporado. Escolha outro vídeo.',
  150: 'Este vídeo não permite ser incorporado. Escolha outro vídeo.',
  153: 'Vídeo privado. Confira o link no painel.'
};

export default function YouTubeView({ cfg, onEnded, onFail, onBlocked, paused }: {
  cfg: SceneConfig; onEnded: () => void; onFail?: (msg: string) => void;
  onBlocked?: (b: boolean) => void; loop?: boolean; paused?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const [needPlay, setNeedPlay] = useState(false);
  const playedRef = useRef(false);
  const posRef = useRef(0);
  const errorsRef = useRef(0);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const vid = cfg.video_id;
  const start = Math.max(0, cfg.start || 0);
  const end = Math.max(0, cfg.end || 0);
  const wantMute = cfg.mute ?? true;

  function restart() {
    // Loop no MESMO player: sem recriar, sem tela de play
    try {
      playerRef.current?.seekTo(start, true);
      playerRef.current?.playVideo();
    } catch {}
  }

  function tryStart() {
    try {
      playerRef.current?.mute();
      playerRef.current?.playVideo();
    } catch {}
  }

  useEffect(() => {
    try {
      if (paused) playerRef.current?.pauseVideo?.();
      else if (playedRef.current) playerRef.current?.playVideo?.();
    } catch {}
  }, [paused]);

  useEffect(() => {
    if (!needPlay) return;
    const go = () => tryStart();
    window.addEventListener('keydown', go);
    return () => window.removeEventListener('keydown', go);
  }, [needPlay]);

  useEffect(() => {
    if (!vid) { onFail?.('Cena sem vídeo: configure o link do YouTube no painel.'); return; }
    let alive = true;
    let watch: any = null;
    playedRef.current = false;
    posRef.current = start;
    setNeedPlay(false);

    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    hostRef.current?.appendChild(host);

    const setBlocked = (b: boolean) => { setNeedPlay(b); onBlocked?.(b); };

    loadYT().then((YT) => {
      if (!alive) return;
      const origin = /^https?:/i.test(window.location.protocol) ? window.location.origin : undefined;

      playerRef.current = new YT.Player(host, {
        videoId: vid,
        playerVars: {
          autoplay: 1,
          mute: 1, // SEMPRE nasce mudo, senao a TV bloqueia
          controls: 0, disablekb: 1, modestbranding: 1,
          rel: 0, fs: 0, playsinline: 1,
          ...(origin ? { origin } : {}),
          start
        },
        events: {
          onReady: (e: any) => {
            if (!alive) return;
            try {
              e.target.mute();
              // SEM seekTo aqui: ele cancela o autoplay na TV
              if (!pausedRef.current) e.target.playVideo();
            } catch {}

            watch = setInterval(() => {
              try {
                const p = playerRef.current;
                if (!p?.getCurrentTime) return;
                const t = p.getCurrentTime();
                const st = p.getPlayerState();
                const d = p.getDuration() || 0;
                if (st === 1) { // PLAYING
                  playedRef.current = true;
                  posRef.current = t;
                  errorsRef.current = 0;
                  setBlocked(false);
                  if (!wantMute) { try { p.unMute(); } catch {} }
                  if (end > start && t >= end) restart();
                  else if (d > 0 && t >= d - 0.5) restart();
                }
              } catch {}
            }, 700);
          },
          onStateChange: (e: any) => {
            if (e.data === 1) { playedRef.current = true; setBlocked(false); }
            if (e.data === 0) restart(); // ENDED: volta do comeco, mesmo player
          },
          onError: (e: any) => {
            const code = Number(e?.data);
            if (code === 5) {
              // Erro 5: retoma no MESMO player, nao destroi o iframe
              errorsRef.current += 1;
              setTimeout(() => {
                if (!alive) return;
                try {
                  playerRef.current?.mute();
                  if (posRef.current > start + 2) playerRef.current?.seekTo(posRef.current - 1, true);
                  playerRef.current?.playVideo();
                } catch {}
              }, 1000);
              return;
            }
            onFail?.(YT_ERRORS[code] || 'O YouTube não pôde exibir este vídeo.');
          }
        }
      });

      // Bloqueado: mostra o play e continua tentando
      const iv = setInterval(() => {
        if (!alive || playedRef.current) { clearInterval(iv); return; }
        setBlocked(true);
        tryStart();
      }, 4000);
      watch = watch; // mantem referencia
      (host as any)._iv = iv;
    }).catch(() => onFail?.('Não foi possível carregar o YouTube. Verifique a conexão da TV.'));

    return () => {
      alive = false;
      if (watch) clearInterval(watch);
      if ((host as any)._iv) clearInterval((host as any)._iv);
      try { playerRef.current?.destroy?.(); } catch {}
      playerRef.current = null;
      try { host.remove(); } catch {}
    };
  }, [vid]);

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#000' }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      {needPlay && (
        <div className="yt-tap-layer" onClick={tryStart} onTouchStart={tryStart} onMouseDown={tryStart} />
      )}
      {needPlay && (
        <button className="yt-play-btn" title="Tocar vídeo" onClick={tryStart}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z" /></svg>
        </button>
      )}
      {needPlay && <div className="yt-play-msg">Toque na tela para tocar o vídeo.</div>}
    </div>
  );
}
