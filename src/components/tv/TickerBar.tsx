import { CSSProperties } from 'react';
import { Ticker } from '../../lib/types';

export const TICKER_TEMPLATES: Array<{ v: string; label: string; desc: string }> = [
  { v: 'classico', label: 'Clássico', desc: 'Barra escura, texto branco' },
  { v: 'claro', label: 'Claro', desc: 'Fundo branco, texto escuro' },
  { v: 'destaque', label: 'Destaque', desc: 'Fundo verde da marca' },
  { v: 'minimalista', label: 'Minimalista', desc: 'Sem fundo, texto com sombra' }
];

// Aplica os estilos-base do modelo escolhido; o usuario pode sobrepor depois.
export function templateDefaults(tpl: string): Partial<Ticker> {
  if (tpl === 'claro') return { color: '#111827', bg_color: '#FFFFFF', bg_opacity: 85 };
  if (tpl === 'destaque') return { color: '#0B1F16', bg_color: '#22C55E', bg_opacity: 90 };
  if (tpl === 'minimalista') return { color: '#FFFFFF', bg_color: '#111827', bg_opacity: 0 };
  return { color: '#FFFFFF', bg_color: '#111827', bg_opacity: 70 };
}

// Componente unico do letreiro: usado pela TV e pela previa do painel,
// garantindo que o que se ve na configuracao e o que aparece na TV.
export default function TickerBar({ ticker, text, preview }: { ticker: Ticker; text: string; preview?: boolean }) {
  if (!text) return null;
  const tpl = ticker.template || 'classico';
  const vertical = ticker.pos === 'left' || ticker.pos === 'right';
  const isRev = ticker.direction === 'right' || ticker.direction === 'down';
  const speed = Math.max(20, ticker.speed || 80);
  const duration = Math.max(10, ((text.length || 40) * 0.5) / speed * 40);
  const sep = ticker.separator || '  •  ';
  const bgHex = ticker.bg_color || '#111827';
  const op = ticker.bg_opacity ?? 70;
  const bg = tpl === 'minimalista'
    ? 'transparent'
    : `rgba(${parseInt(bgHex.slice(1, 3), 16) || 0},${parseInt(bgHex.slice(3, 5), 16) || 0},${parseInt(bgHex.slice(5, 7), 16) || 0},${op / 100})`;
  const fs = preview ? Math.min(ticker.font_size || 42, 20) : (ticker.font_size || 42);
  const textStyle: CSSProperties = {
    fontFamily: `'${ticker.font_family || 'Inter'}', sans-serif`,
    fontSize: fs,
    color: ticker.color || '#FFFFFF',
    fontWeight: tpl === 'claro' ? 600 : 700,
    textShadow: tpl === 'minimalista' ? '0 2px 10px rgba(0,0,0,.7)' : 'none',
    whiteSpace: 'nowrap'
  };
  const chunk = (
    <span style={{ ...textStyle, display: 'inline-flex', alignItems: 'center' }}>
      {text}{sep}
    </span>
  );
  return (
    <div
      className={'tk-layer pos-' + (ticker.pos || 'bottom') + (ticker.overlay ? ' ov' : '')}
      style={{
        background: bg,
        transform: `rotate(${ticker.angle || 0}deg)`,
        width: vertical ? Math.max(40, fs * 1.6) : undefined,
        height: vertical ? undefined : fs * 1.5 + 20,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <div
        className={'tk-track ' + (vertical ? 'v' : 'h') + (isRev ? ' rev' : '')}
        style={{ animationDuration: `${duration}s` }}
      >
        {chunk}{chunk}
      </div>
    </div>
  );
}
