import { useEffect, useRef, useState } from 'react';
import { Scene, Ticker, SceneConfig, Orientation } from '../../lib/types';
import { hexToRgba, filterCss, pad2 } from '../../lib/utils';
import YouTubeView from './YouTubeView';
import WeatherView from './WeatherView';
import RssView from './RssView';
import SiteView from './SiteView';
import BannerView from './BannerView';
import ZoneLayout from './ZoneLayout';
import { ClockView } from './ClockView';

export default function SceneView({ scene, orientation, scenes, onEnded, onFail, onBlocked, active, attempt, tickers, loop, paused }: {
  scene: Scene;
  orientation: Orientation;
  scenes: Scene[];
  onEnded: () => void;
  onFail?: (msg: string) => void;
  onBlocked?: (b: boolean) => void;
  active?: boolean; // e a cena sendo exibida agora (YouTube fica montado sempre)
  attempt?: number; // muda para pedir um player novo (reinicio/reinicio apos erro)
  tickers: Ticker[];
  loop?: boolean;
  paused?: boolean;
}) {
  const cfg = scene.config || {};

  switch (scene.type) {
    case 'youtube': return <YouTubeView cfg={cfg} active={active} attempt={attempt} onEnded={onEnded} onFail={onFail} onBlocked={onBlocked} loop={loop} paused={paused} />;
    case 'video': return <VideoView cfg={cfg} onEnded={onEnded} loop={loop} paused={paused} />;
    case 'image': return <ImageView cfg={cfg} />;
    case 'text': return <TextView cfg={cfg} />;
    case 'weather': return <WeatherView cfg={cfg} orientation={orientation} />;
    case 'rss': return <RssView cfg={cfg} onEnded={onEnded} />;
    case 'site': return <SiteView cfg={cfg} />;
    case 'banner': return <BannerView cfg={cfg} orientation={orientation} />;
    case 'zones': return <ZoneLayout cfg={cfg} orientation={orientation} scenes={scenes} onEnded={onEnded} tickers={tickers} />;
    default: return <div className="zl-empty">Cena vazia</div>;
  }
}

function videoFilterStyle(cfg: SceneConfig): React.CSSProperties {
  return { background: cfg.bg || '#000' };
}

function VideoView({ cfg, onEnded, loop, paused }: { cfg: SceneConfig; onEnded: () => void; loop?: boolean; paused?: boolean }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const firedRef = useRef(false);

  useEffect(() => {
    firedRef.current = false;
    const el = ref.current;
    if (!el) return;
    el.muted = cfg.video_mute ?? true;
    el.play().catch(() => { /* autoplay bloqueado: espera interacao */ });
  }, [cfg.video_url, cfg.video_mute]);

  // pausar/retomar pelo controle da TV
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (paused) el.pause();
    else el.play().catch(() => { /* segue */ });
  }, [paused]);

  function handleEnded() {
    if (firedRef.current) return;
    firedRef.current = true;
    if (loop) {
      // item unico de video: repete sozinho para sempre
      firedRef.current = false;
      const el = ref.current;
      if (el) { el.currentTime = 0; el.play().catch(() => { /* segue */ }); }
      return;
    }
    onEnded();
  }

  return (
    <div style={{ ...videoFilterStyle(cfg), position: 'absolute', inset: 0 }}>
      {cfg.video_url && (
        <video
          ref={ref}
          src={cfg.video_url}
          style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#000' }}
          playsInline
          autoPlay
          loop={loop}
          muted={cfg.video_mute ?? true}
          onEnded={handleEnded}
          onError={() => setTimeout(handleEnded, 1000)}
        />
      )}
    </div>
  );
}

function ImageView({ cfg }: { cfg: SceneConfig }) {
  const f = cfg.filters || { brightness: 100, contrast: 100, saturate: 100, blur: 0, grayscale: 0, sepia: 0 };
  const fit = cfg.fit || 'cover';
  return (
    <div style={{ position: 'absolute', inset: 0, background: cfg.bg || '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {cfg.image_url && (
        <img
          src={cfg.image_url}
          alt=""
          draggable={false}
          style={{
            width: fit === 'contain' ? '100%' : '100%',
            height: fit === 'contain' ? '100%' : '100%',
            objectFit: fit as any,
            transform: `rotate(${cfg.rotate || 0}deg) scaleX(${cfg.flip_h ? -1 : 1}) scaleY(${cfg.flip_v ? -1 : 1})`,
            borderRadius: cfg.radius || 0,
            border: cfg.border_w ? `${cfg.border_w}px solid ${cfg.border_color || '#fff'}` : undefined,
            opacity: (cfg.opacity ?? 100) / 100,
            filter: filterCss(f),
            maxWidth: '100%',
            maxHeight: '100%'
          }}
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
      )}
    </div>
  );
}

function renderHighlight(text: string, color: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) {
      return <span key={i} className="xt-hl" style={{ background: color, color: '#0B1F16' }}>{p.slice(2, -2)}</span>;
    }
    return <span key={i}>{p}</span>;
  });
}

export function TextView({ cfg, compact }: { cfg: SceneConfig; compact?: boolean }) {
  const hasBg = (cfg.text_bg_opacity ?? 0) > 0;
  return (
    <div className="xt" style={{ background: cfg.bg || '#000', justifyContent: cfg.align === 'left' ? 'flex-start' : cfg.align === 'right' ? 'flex-end' : 'center', textAlign: (cfg.align || 'center') as any, padding: compact ? 10 : undefined }}>
      <div
        className="xt-box"
        style={{
          fontFamily: `'${cfg.font_family || 'Inter'}', sans-serif`,
          fontSize: compact ? Math.max(16, (cfg.font_size || 90) * 0.4) : `${(cfg.font_size || 90) / 10.8}vmin`,
          fontWeight: cfg.bold ? 800 : 400,
          fontStyle: cfg.italic ? 'italic' : 'normal',
          color: cfg.font_color || '#FFFFFF',
          background: hasBg ? hexToRgba(cfg.text_bg_color || '#111827', cfg.text_bg_opacity!) : undefined,
          borderRadius: hasBg ? 20 : undefined,
          padding: hasBg ? `${cfg.padding_v ?? 30}px 40px` : 0,
          textShadow: cfg.shadow && !cfg.gradient ? '0 6px 24px rgba(0,0,0,.6)' : undefined,
          WebkitTextStroke: cfg.outline && !cfg.gradient ? `2px ${cfg.outline_color || '#000'}` : undefined,
          ...(cfg.gradient ? {
            background: `linear-gradient(90deg, ${cfg.font_color || '#fff'}, ${cfg.gradient_color || '#22C55E'})`,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent'
          } : {})
        }}
      >
        {renderHighlight(cfg.text || '', cfg.highlight_color || '#22C55E')}
      </div>
    </div>
  );
}

export function PartnerInline({ partner }: { partner: any }) { return null; }

export function ClockViewFull({ cfg }: { cfg: SceneConfig }) {
  return (
    <div style={{ position: 'absolute', inset: 0, background: cfg.bg || '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <ClockView size={12} />
    </div>
  );
}
