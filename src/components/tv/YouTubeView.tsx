import { useEffect, useRef, useState } from 'react';
import { SceneConfig } from '../../lib/types';
import { loadYT } from '../../lib/youtube';

// Regras de avanco (nenhum timer fixo encerra um video tocando):
// - ENDED (terminou de verdade) avanca, exceto quando loop=true (repete);
// - fim configurado (cfg.end) avanca ao alcancar;
// - rede de seguranca: t >= getDuration() - 0.6 (duracao REAL do player);
//   getDuration() == 0 -> espera carregar, sem tempo padrao;
// - video indisponivel/privado (onError) pula para o proximo slide;
// - autoplay bloqueado: botao proprio pequeno e redondo no centro apos 5s;
//   se em +10s ninguem clicou e nada tocou, pula o slide (antes de tocar).
export default function YouTubeView({ cfg, onEnded, loop, paused }: {
  cfg: SceneConfig; onEnded: () => void; loop?: boolean; paused?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const [needPlay, setNeedPlay] = useState(false);
  const endedRef = useRef(false);
  const everPlayedRef = useRef(false);
  const realDurRef = useRef(0);
  const loopRef = useRef(!!loop);
  loopRef.current = !!loop;

  const vid = cfg.video_id;
  const playingRef = useRef(false);

  // pausar/retomar pelo controle da TV
  useEffect(() => {
    try {
      if (!playerRef.current) return;
      if (paused) playerRef.current.pauseVideo?.();
      else playerRef.current.playVideo?.();
    } catch { /* segue */ }
  }, [paused]);

  useEffect(() => {
    if (!vid) return;
    let alive = true;
    let watch: any = null;
    endedRef.current = false;
    everPlayedRef.current = false;
    realDurRef.current = 0;
    playingRef.current = false;
    setNeedPlay(false);
    // div novo a cada montagem: a API do YouTube substitui o elemento por um iframe
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    hostRef.current?.appendChild(host);

    const finish = () => {
      if (!alive || endedRef.current) return;
      endedRef.current = true;
      onEnded();
    };

    loadYT().then((YT) => {
      if (!alive) return;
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
            try {
              if (cfg.mute ?? true) e.target.mute();
              e.target.seekTo(start, true);
              e.target.playVideo();
            } catch { /* segue */ }
            let lastT = -1;
            watch = setInterval(() => {
              try {
                const p = playerRef.current;
                if (!p?.getCurrentTime) return;
                const t = p.getCurrentTime();
                const st = p.getPlayerState();
                if (st === 1) {
                  everPlayedRef.current = true;
                  setNeedPlay(false);
                  const d = p.getDuration();
                  if (d > 0 && !realDurRef.current) realDurRef.current = d;
                  // rede de seguranca com duracao REAL: fim do video, sem timer fixo
                  if (d > 0 && t >= d - 0.6) {
                    if (loopRef.current) { try { p.seekTo(start || 0, true); } catch { /* segue */ } }
                    else finish();
                  }
                  if (end > start && t >= end) finish();
                  if (Math.abs(t - lastT) > 0.05) lastT = t;
                }
              } catch { /* segue */ }
            }, 700);
          },
          onStateChange: (e: any) => {
            const YTST = (window as any).YT?.PlayerState || {};
            if (e.data === YTST.PLAYING) {
              everPlayedRef.current = true;
              setNeedPlay(false);
              try {
                const d = e.target.getDuration();
                if (d > 0 && !realDurRef.current) realDurRef.current = d;
              } catch { /* segue */ }
            }
            if (e.data === YTST.ENDED) {
              if (loopRef.current) {
                try { e.target.seekTo(start || 0, true); e.target.playVideo(); } catch { /* segue */ }
              } else finish();
            }
          },
          onError: () => finish() // video privado/indisponivel/removido: pula
        }
      });
    }).catch(() => finish());

    // autoplay bloqueado? 5s sem tocar mostra botao proprio; 15s pula o slide.
    // Nada disto corta um video que ja esta tocando.
    const playTimer = setTimeout(() => {
      if (!everPlayedRef.current && alive) {
        setNeedPlay(true);
        const skipTimer = setTimeout(() => {
          if (!everPlayedRef.current && alive) finish();
        }, 10000);
        (window as any).__ytSkip = skipTimer;
      }
    }, 5000);
    (window as any).__ytPlayTimer = playTimer;

    return () => {
      alive = false;
      clearTimeout(playTimer);
      try { clearTimeout((window as any).__ytSkip); } catch { /* segue */ }
      if (watch) clearInterval(watch);
      try { playerRef.current?.destroy?.(); } catch { /* segue */ }
      playerRef.current = null;
      try { host.remove(); } catch { /* segue */ }
    };
  }, [vid, cfg.start, cfg.end, cfg.mute, cfg.play_full, loop]);

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      {needPlay && (
        <button
          className="yt-play-btn"
          title="Tocar"
          onClick={(ev) => {
            ev.stopPropagation();
            try { playerRef.current?.unMute?.(); playerRef.current?.playVideo?.(); } catch { /* segue */ }
            setNeedPlay(false);
          }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z" /></svg>
        </button>
      )}
    </div>
  );
}
