import { SceneConfig, Zone, Scene, Ticker, Orientation } from '../../lib/types';
import SceneView from './SceneView';
import { ClockView } from './ClockView';

export default function ZoneLayout({ cfg, orientation, scenes, onEnded, tickers }: {
  cfg: SceneConfig; orientation: Orientation; scenes: Scene[]; onEnded: () => void; tickers: Ticker[];
}) {
  const zones: Zone[] = cfg.zones || [];
  const gap = 0.4; // %

  return (
    <div className="zl" style={{ background: cfg.bg || '#000' }}>
      {zones.map((z) => (
        <div key={z.id} className="zl-zone" style={{
          left: `${z.x}%`, top: `${z.y}%`,
          width: `calc(${z.w}% - ${gap * 2}%)`, height: `calc(${z.h}% - ${gap * 2}%)`,
          margin: `${gap}%`
        }}>
          <ZoneContent zone={z} orientation={orientation} scenes={scenes} onEnded={onEnded} tickers={tickers} />
        </div>
      ))}
    </div>
  );
}

function ZoneContent({ zone, orientation, scenes, onEnded, tickers }: {
  zone: Zone; orientation: Orientation; scenes: Scene[]; onEnded: () => void; tickers: Ticker[];
}) {
  const cfg: SceneConfig = zone.config || {};

  if (zone.type === 'scene' && zone.scene_id) {
    const s = scenes.find((x) => x.id === zone.scene_id);
    if (!s) return <div className="zl-empty">Cena não encontrada</div>;
    return <SceneView scene={s} orientation={orientation} scenes={scenes} onEnded={onEnded} tickers={tickers} />;
  }

  if (zone.type === 'clock') {
    return (
      <div style={{ position: 'absolute', inset: 0, background: cfg.bg || '#0B1220', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <ClockView size={7} />
      </div>
    );
  }

  if (zone.type === 'ticker') {
    return <ZoneTicker text={cfg.text || 'Letreiro da zona'} speed={cfg.rss_rotate ?? 80} color={cfg.font_color || '#FFFFFF'} bg={cfg.bg || '#111827'} />;
  }

  // demais tipos: renderiza como mini-cena
  const fake: Scene = {
    id: 'zone-' + zone.id,
    playlist_id: null,
    name: 'Zona',
    type: zone.type as any,
    active: true,
    duration_sec: 0,
    position: 0,
    config: cfg
  };
  return <SceneView scene={fake} orientation={orientation} scenes={scenes} onEnded={onEnded} tickers={tickers} />;
}

function ZoneTicker({ text, speed, color, bg }: { text: string; speed: number; color: string; bg: string }) {
  const dur = Math.max(8, text.length * 0.25 * (80 / Math.max(20, speed)));
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', background: bg, overflow: 'hidden' }}>
      <div className="tk-track h" style={{ animationDuration: `${dur}s` }}>
        {[0, 1].map((n) => (
          <span key={n} style={{ color, fontFamily: 'Inter, sans-serif', fontWeight: 700, fontSize: '3vmin', padding: '0 20px', whiteSpace: 'nowrap' }}>
            {text + '   •   '}
          </span>
        ))}
      </div>
    </div>
  );
}
