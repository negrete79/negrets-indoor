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

export default function YouTubeView({ cfg, onFail, onBlocked, paused }: {
  cfg: SceneConfig;
  onEnded: () => void;
  onFail?: (msg: string) => void;
  onBlocked?: (b: boolean) => void;
  loop?: boolean;
  paused?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const [needPlay, setNeedPlay] = useState(false);
  const playedRef = useRef(false);
  const posRef = useRef(0);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const vid = cfg.video_id;
  const start = Math.max(0, cfg.start || 0);
  const end = Math.max(0, cfg.end || 0);
  const wantMute = cfg.mute ?? true;

  useEffect(() => {
    if (!vid) {
      onFail?.('Cena sem vídeo: configure o link do YouTube no painel.');
      return;
    }

    let alive = true;
    let watch: ReturnType<typeof setInterval> | null = null;
    playedRef.current = false;
    posRef.current = start;
    setNeedPlay(false);

    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    hostRef.current?.appendChild(host);

    const setBlocked = (b: boolean) => {
      setNeedPlay(b);
      onBlocked?.(b);
    };

    const play = () => {
      try { playerRef.current?.playVideo(); } catch {}
    };

    const restart = () => {
      try { playerRef.current?.seekTo(start, true); } catch {}
      play();
    };

    loadYT().then((YT) => {
      if (!alive) return;
      const origin = /^https?:/i.test(window.location.protocol)
        ? window.location.origin
        : undefined;

      playerRef.current = new YT.Player(host, {
        videoId: vid,
        playerVars: {
          autoplay: 1,
          mute: wantMute ? 1 : 0,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          fs: 0,
          playsinline: 1,
          ...(origin ? { origin } : {}),
          start
        },
        events: {
          onReady: (e: any) => {
            if (!alive) return;
            try {
              if (wantMute) e.target.mute();
              else e.target.unMute();
              if (!pausedRef.current) e.target.playVideo();
            } catch {}

            watch = setInterval(() => {
              try {
                const p = playerRef.current;
                if (!p?.getPlayerState) return;
                const state = p.getPlayerState();
                const time = p.getCurrentTime() || 0;
                const duration = p.getDuration() || 0;

                if (state === 1) {
                  playedRef.current = true;
                  posRef.current = time;
                  setBlocked(false);
                  if (end > start && time >= end) restart();
                  else if (duration > 0 && time >= duration - 0.5) restart();
                } else if (!pausedRef.current && (state === 2 || state === 5 || state === -1)) {
                  if (!playedRef.current) setBlocked(true);
                  play();
                }
              } catch {}
            }, 1000);
          },
          onStateChange: (e: any) => {
            if (e.data === 1) {
              playedRef.current = true;
              setBlocked(false);
            }
            if (e.data === 0) restart();
          },
          onError: (e: any) => {
            const code = Number(e?.data);
            if (code === 5) {
              setTimeout(() => {
                if (!alive) return;
                try {
                  if (posRef.current > start + 2) {
                    playerRef.current?.seekTo(posRef.current - 1, true);
                  }
                } catch {}
                play();
              }, 1000);
              return;
            }
            onFail?.(YT_ERRORS[code] || 'O YouTube não pôde exibir este vídeo.');
          }
        }
      });
    }).catch(() => {
      onFail?.('Não foi possível carregar o YouTube. Verifique a conexão da TV.');
    });

    return () => {
      alive = false;
      if (watch) clearInterval(watch);
      try { playerRef.current?.destroy?.(); } catch {}
      playerRef.current = null;
      try { host.remove(); } catch {}
    };
  }, [vid]);

  useEffect(() => {
    try {
      if (paused) playerRef.current?.pauseVideo?.();
      else if (playedRef.current) playerRef.current?.playVideo?.();
    } catch {}
  }, [paused]);

  const tryStart = () => {
    try {
      if (wantMute) playerRef.current?.mute();
      else playerRef.current?.unMute();
      playerRef.current?.playVideo();
    } catch {}
  };

  useEffect(() => {
    if (!needPlay) return;
    window.addEventListener('keydown', tryStart);
    return () => window.removeEventListener('keydown', tryStart);
  }, [needPlay]);

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#000' }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />

      {needPlay && (
        <div
          onClick={tryStart}
          onTouchStart={tryStart}
          onMouseDown={tryStart}
          style={{ position: 'absolute', inset: 0, zIndex: 5 }}
        />
      )}

      {needPlay && (
        <button
          title="Tocar vídeo"
          onClick={tryStart}
          style={{
            position: 'absolute', left: '50%', top: '50%',
            transform: 'translate(-50%, -50%)', zIndex: 6,
            width: 84, height: 84, borderRadius: '50%', border: 'none',
            background: 'rgba(0,0,0,0.65)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
          }}
        >
          <svg width="34" height="34" viewBox="0 0 24 24" fill="#fff">
            <path d="M8 5v14l11-7z" />
          </svg>
        </button>
      )}

      {needPlay && (
        <div style={{
          position: 'absolute', left: 0, right: 0, bottom: 40, zIndex: 6,
          textAlign: 'center', color: '#fff', fontSize: 20
        }}>
          Toque na tela para tocar o vídeo.
        </div>
      )}
    </div>
  );
}
