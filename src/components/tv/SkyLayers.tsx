// Camadas de fundo animado para os temas de clima.
// Todas sao puramente decorativas (CSS puro, sem imagens) e rodam atras do
// conteudo, compativel com navegadores de Smart TV antigos (keyframes simples).

import { wmoIcon } from '../../lib/weather';

export type SkyKind = 'sun' | 'cloud' | 'rain' | 'snow' | 'storm';

function Stars({ count, night = true }: { count: number; night?: boolean }) {
  if (!night) return null;
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <span key={'st' + i} className="sky-star" style={{
          left: ((i * 37) % 100) + '%', top: ((i * 23) % 52) + '%',
          width: i % 9 === 0 ? 6 : i % 5 === 0 ? 5 : 3,
          height: i % 9 === 0 ? 6 : i % 5 === 0 ? 5 : 3,
          animationDuration: (1.8 + (i % 6)) + 's',
          animationDelay: ((i % 7) * 0.35) + 's'
        }} />
      ))}
    </>
  );
}

function Clouds({ dark, count = 3 }: { dark?: boolean; count?: number }) {
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <div key={'cl' + i} className="sky-cloud" style={{
          top: (6 + i * 9) + '%', width: (26 + i * 6) + 'vmin', height: (8 + i * 1.5) + 'vmin',
          background: dark ? 'rgba(23,33,54,.92)' : 'rgba(255,255,255,.85)',
          opacity: dark ? 0.9 : 0.45 + i * 0.15,
          animationDuration: (60 + i * 25) + 's', animationDelay: (-(i * 20)) + 's'
        }} />
      ))}
    </>
  );
}

function Drops({ count = 26 }: { count?: number }) {
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <span key={'dr' + i} className="sky-drop" style={{
          left: ((i * 3.6) % 100) + '%', height: (12 + (i % 4) * 6) + 'px',
          animationDuration: (0.9 + (i % 6) * 0.15) + 's', animationDelay: ((i % 10) * 0.2) + 's'
        }} />
      ))}
    </>
  );
}

function Flakes() {
  return (
    <>
      {[...Array(28)].map((_, i) => (
        <span key={'fl' + i} className="sky-drop" style={{
          left: ((i * 3.3) % 100) + '%', width: 6, height: 6, borderRadius: '50%',
          background: 'rgba(255,255,255,.85)', animationDuration: (5 + (i % 6)) + 's',
          animationDelay: ((i % 8) * 0.6) + 's'
        }} />
      ))}
    </>
  );
}

// Fundo muda em tempo real conforme o clima atual (dia)
const DAY_BG: Record<SkyKind, string> = {
  sun: 'linear-gradient(180deg,#0EA5E9 0%,#7DD3FC 100%)',
  cloud: 'linear-gradient(180deg,#7C8BA1 0%,#B6C2D2 100%)',
  rain: 'linear-gradient(180deg,#2B3A52 0%,#46597A 100%)',
  snow: 'linear-gradient(180deg,#8FB8E8 0%,#DCEBFA 100%)',
  storm: 'linear-gradient(180deg,#0B1120 0%,#1E293B 100%)'
};

// Tema "ceu" durante o DIA: sol, nublado, chuva, neve ou tempestade em tempo real
export function SkyLayer({ kind }: { kind: SkyKind }) {
  const gloomy = kind === 'rain' || kind === 'storm';
  return (
    <div className="sky-layer" style={{ background: DAY_BG[kind] }}>
      {(kind === 'sun' || kind === 'cloud') && (
        <div className="sky-sun" style={{ top: '7%', right: '9%' }}>{wmoIcon(0, 170)}</div>
      )}
      <Clouds dark={gloomy} count={kind === 'sun' ? 2 : 3} />
      {gloomy && <Drops />}
      {kind === 'snow' && <Flakes />}
      {kind === 'storm' && <div className="sky-flash" />}
    </div>
  );
}

// NOITE estrelada: lua, estrelas cadentes, montanhas e chao (estilo app de clima)
export function NightLayer({ kind, always = false }: { kind?: SkyKind; always?: boolean }) {
  const drops = kind === 'rain' || kind === 'storm';
  return (
    <div className="sky-layer" style={{ background: 'linear-gradient(180deg,#020617 0%,#0B1220 52%,#13203A 100%)' }}>
      <Stars count={56} />
      <span className="sky-shooting" style={{ left: '10%', top: '10%', animationDelay: '2s' }} />
      <span className="sky-shooting" style={{ left: '52%', top: '16%', animationDelay: '7s', animationDuration: '12s' }} />
      <span className="sky-shooting" style={{ left: '30%', top: '6%', animationDelay: '13s', animationDuration: '10s' }} />
      <div className="sky-moon" style={{ right: '9%', top: '7%' }} />
      <div className="sky-mount" style={{ left: '-6%', width: '68%', height: '24vmin', background: '#101A2E', clipPath: 'polygon(0 100%, 0 42%, 18% 16%, 34% 46%, 50% 10%, 66% 40%, 82% 20%, 100% 48%, 100% 100%)' }} />
      <div className="sky-mount" style={{ right: '-8%', width: '76%', height: '19vmin', background: '#0B1324', clipPath: 'polygon(0 100%, 0 55%, 16% 30%, 32% 58%, 52% 16%, 70% 50%, 86% 32%, 100% 60%, 100% 100%)' }} />
      <div className="sky-mount" style={{ left: '14%', width: '100%', height: '13vmin', background: '#060B16', clipPath: 'polygon(0 100%, 0 50%, 22% 26%, 40% 55%, 58% 28%, 76% 58%, 92% 38%, 100% 55%, 100% 100%)' }} />
      <div className="sky-ground" />
      {drops && <Drops count={22} />}
      {kind === 'storm' && <div className="sky-flash" />}
    </div>
  );
}

// AURORA boreal: cortinas de luz ondulando sobre a noite
export function AuroraLayer() {
  return (
    <div className="sky-layer" style={{ background: 'linear-gradient(180deg,#010510 0%,#061021 60%,#0A1428 100%)' }}>
      <Stars count={44} />
      <div className="aurora" style={{ top: '5%', height: '34%', background: 'linear-gradient(90deg, transparent 0%, rgba(52,211,153,.55) 30%, rgba(34,211,238,.5) 55%, transparent 90%)', animationDuration: '9s' }} />
      <div className="aurora" style={{ top: '15%', height: '40%', background: 'linear-gradient(90deg, transparent 5%, rgba(167,139,250,.42) 35%, rgba(59,130,246,.45) 62%, transparent 92%)', animationDuration: '13s', animationDelay: '-4s' }} />
      <div className="aurora" style={{ top: '0%', height: '46%', background: 'linear-gradient(90deg, transparent 10%, rgba(74,222,128,.3) 45%, rgba(14,165,233,.35) 72%, transparent 95%)', animationDuration: '17s', animationDelay: '-8s' }} />
      <div className="sky-mount" style={{ left: '-4%', width: '62%', height: '18vmin', background: '#040910', clipPath: 'polygon(0 100%, 0 55%, 20% 22%, 40% 52%, 62% 16%, 80% 48%, 100% 30%, 100% 100%)' }} />
      <div className="sky-mount" style={{ right: '-6%', width: '64%', height: '14vmin', background: '#03060C', clipPath: 'polygon(0 100%, 0 48%, 24% 26%, 46% 56%, 68% 24%, 88% 50%, 100% 40%, 100% 100%)' }} />
      <div className="sky-ground" style={{ background: '#02050A' }} />
    </div>
  );
}

// ONDAS do mar: sol/lua no horizonte com camadas de agua balançando
export function SeaLayer({ night }: { night: boolean }) {
  const day = !night;
  return (
    <div className="sky-layer" style={{ background: day
      ? 'linear-gradient(180deg,#0EA5E9 0%,#7DD3FC 55%,#BAE6FD 100%)'
      : 'linear-gradient(180deg,#020617 0%,#0B1220 60%,#101C33 100%)' }}>
      <Stars count={30} night={!day} />
      {day
        ? <div className="sky-sun" style={{ left: '13%', top: '9%' }}>{wmoIcon(0, 150)}</div>
        : <div className="sky-moon" style={{ right: '13%', top: '8%' }} />}
      <div className="sea-wave" style={{ bottom: '17vmin', height: '15vmin', background: day ? '#22B0E8' : '#0C2244', borderRadius: '48% 52% 0 0 / 100% 80% 0 0', animationDuration: '7s' }} />
      <div className="sea-wave" style={{ bottom: '9vmin', height: '17vmin', background: day ? '#0E9BD4' : '#0A1B36', borderRadius: '52% 48% 0 0 / 90% 100% 0 0', animationDuration: '9s', animationDelay: '-3s' }} />
      <div className="sea-wave" style={{ bottom: 0, height: '19vmin', background: day ? '#0773AE' : '#061224', borderRadius: '50% 50% 0 0 / 100% 90% 0 0', animationDuration: '11s', animationDelay: '-6s' }} />
    </div>
  );
}
