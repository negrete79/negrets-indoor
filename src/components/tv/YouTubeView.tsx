import { useEffect, useRef, useState } from 'react';
import { SceneConfig } from '../../lib/types';
import { loadYT } from '../../lib/youtube';

export default function YouTubeView({ cfg, onEnded }: { cfg: SceneConfig; onEnded: () => void }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const [blocked, setBlocked] = useState(false);
  const endedRef = useRef(false);
  const everPlayedRef = useRef(false);

  const vid = cfg.video_id;

  useEffect(() => {
    if (!vid) return;
    let alive = true;
    let watch: any = null;
    endedRef.current = false;
    everPlayedRef.current = false;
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
        width: '1920', height: '1080', videoId: vid,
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
          loop: 0, vq: 'hd1080'
        },
        events: {
          onReady: (e: any) => {
            try {
              if (cfg.mute ?? true) e.target.mute();
              e.target.seekTo(start, true);
              e.target.playVideo();
            } catch { /* segue */ }
            watch = setInterval(() => {
              try {
                const p = playerRef.current;
                if (!p?.getCurrentTime) return;
                const t = p.getCurrentTime();
                const st = p.getPlayerState();
                if (st === 1) everPlayedRef.current = true;
                if (!everPlayedRef.current && t === 0 && (cfg.mute ?? true)) {
                  // tenta de novo: alguns navegadores bloqueiam
                  setBlocked(true);
                }
                if (end > start && t >= end) finish();
              } catch { /* segue */ }
            }, 700);
          },
          onStateChange: (e: any) => {
            const ENDED = (window as any).YT?.PlayerState?.ENDED ?? 0;
            if (e.data === ENDED) finish();
            if (e.data === 1) everPlayedRef.current = true;
          },
          onError: () => finish()
        }
      });
    }).catch(() => finish());

    // rede de seguranca: se nunca tocou em 25s, pula a cena
    const watchdog = setTimeout(() => { if (!everPlayedRef.current) finish(); }, 25000);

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
