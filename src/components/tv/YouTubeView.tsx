import { useEffect, useRef, useState } from 'react';
import { SceneConfig } from '../../lib/types';
import { loadYT } from '../../lib/youtube';

// Regras de avanco:
// - ENDED (terminou) avanca sempre;
// - fim configurado (cfg.end) avanca ao alcancar;
// - o tempo configurado na cena e aplicado pelo TVPlayer (timer) e vale
//   mesmo que o video seja mais longo;
// - video indisponivel/privado (onError) pula para a proxima cena;
// - video que trava sem progresso por 45s tambem pula.
export default function YouTubeView({ cfg, onEnded }: { cfg: SceneConfig; onEnded: () => void }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const [blocked, setBlocked] = useState(false);
  const endedRef = useRef(false);
  const everPlayedRef = useRef(false);
  const realDurRef = useRef(0);

  const vid = cfg.video_id;

  useEffect(() => {
    if (!vid) return;
    let alive = true;
    let watch: any = null;
    endedRef.current = false;
    everPlayedRef.current = false;
    realDurRef.current = 0;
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
          loop: 0
        },
        events: {
          onReady: (e: any) => {
            try {
              if (cfg.mute ?? true) e.target.mute();
              e.target.seekTo(start, true);
              e.target.playVideo();
            } catch { /* segue */ }
            let lastT = -1;
            let stallMs = 0;
            watch = setInterval(() => {
              try {
                const p = playerRef.current;
                if (!p?.getCurrentTime) return;
                const t = p.getCurrentTime();
                const st = p.getPlayerState();
                if (st === 1) {
                  everPlayedRef.current = true;
                  setBlocked(false);
                  const d = p.getDuration();
                  if (d > 0 && !realDurRef.current) realDurRef.current = d;
                  // rede de seguranca para videos longos (3h+): se o ENDED nao
                  // disparar na TV, o tempo real do player encerra a cena
                  if (d > 0 && t >= d - 0.6) finish();
                  // travou sem avancar? (rede/CDN) nao prende a playlist
                  if (Math.abs(t - lastT) < 0.05) {
                    stallMs += 700;
                    if (stallMs > 45000) finish();
                  } else {
                    stallMs = 0;
                  }
                  lastT = t;
                }
                if (end > start && t >= end) finish();
              } catch { /* segue */ }
            }, 700);
          },
          onStateChange: (e: any) => {
            const YTST = (window as any).YT?.PlayerState || {};
            if (e.data === 1) {
              everPlayedRef.current = true;
              try {
                const d = e.target.getDuration();
                if (d > 0 && !realDurRef.current) realDurRef.current = d;
              } catch { /* segue */ }
            }
            if (e.data === YTST.ENDED) finish();
          },
          onError: () => finish() // video privado/indisponivel/removido: pula
        }
      });
    }).catch(() => finish());

    // se nunca comecou a tocar, nao prende a playlist
    const watchdog = setTimeout(() => {
      if (!everPlayedRef.current) {
        setBlocked(true);
        finish();
      }
    }, 30000);

    return () => {
      alive = false;
      clearTimeout(watchdog);
      if (watch) clearInterval(watch);
      try { playerRef.current?.destroy?.(); } catch { /* segue */ }
      playerRef.current = null;
      try { host.remove(); } catch { /* segue */ }
    };
  }, [vid, cfg.start, cfg.end, cfg.mute, cfg.play_full]);

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      {blocked && (
        <div style={{ position: 'absolute', bottom: 20, left: 20, color: '#9CA3AF', fontSize: 14 }}>
          Toque na tela para autorizar o áudio
        </div>
      )}
    </div>
  );
}
