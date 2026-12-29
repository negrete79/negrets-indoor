import { useEffect, useState } from 'react';
import { SceneConfig, WeatherData, Orientation } from '../../lib/types';
import { fetchWeather, wmoDesc, wmoKind, wmoIcon } from '../../lib/weather';
import { ClockView } from './ClockView';

type SkyKind = 'sun' | 'cloud' | 'rain' | 'snow' | 'storm';

// Fundos do tema "ceu animado": mudam conforme o tempo real e o dia/noite.
const SKY_BG: Record<SkyKind, { day: string; night: string }> = {
  sun: { day: 'linear-gradient(180deg,#0EA5E9 0%,#7DD3FC 100%)', night: 'linear-gradient(180deg,#0B1220 0%,#1E293B 100%)' },
  cloud: { day: 'linear-gradient(180deg,#64748B 0%,#94A3B8 100%)', night: 'linear-gradient(180deg,#111827 0%,#334155 100%)' },
  rain: { day: 'linear-gradient(180deg,#334155 0%,#475569 100%)', night: 'linear-gradient(180deg,#0F172A 0%,#1E293B 100%)' },
  snow: { day: 'linear-gradient(180deg,#475569 0%,#94A3B8 100%)', night: 'linear-gradient(180deg,#0F172A 0%,#334155 100%)' },
  storm: { day: 'linear-gradient(180deg,#1E293B 0%,#334155 100%)', night: 'linear-gradient(180deg,#020617 0%,#0F172A 100%)' }
};

function SkyLayer({ kind, night }: { kind: SkyKind; night: boolean }) {
  const drops = kind === 'rain' || kind === 'storm' ? [...Array(28)] : null;
  const flakes = kind === 'snow' ? [...Array(30)] : null;
  const stars = night ? [...Array(36)] : null;
  return (
    <div className="sky-layer" style={{ background: night ? SKY_BG[kind].night : SKY_BG[kind].day }}>
      {stars && stars.map((_, i) => (
        <span key={'s' + i} className="sky-star" style={{
          left: ((i * 37) % 100) + '%', top: ((i * 23) % 55) + '%',
          width: i % 7 === 0 ? 6 : 4, height: i % 7 === 0 ? 6 : 4,
          animationDuration: (2 + (i % 5)) + 's', animationDelay: ((i % 7) * 0.3) + 's'
        }} />
      ))}
      {!night && (kind === 'sun' || kind === 'cloud') && (
        <div className="sky-sun" style={{ top: '7%', right: '9%' }}>{wmoIcon(0, 170)}</div>
      )}
      {kind !== 'sun' && [0, 1, 2].map((i) => (
        <div key={'c' + i} className="sky-cloud" style={{
          top: (6 + i * 9) + '%', width: (26 + i * 6) + 'vmin', height: (8 + i * 1.5) + 'vmin',
          opacity: 0.45 + i * 0.15, animationDuration: (60 + i * 25) + 's', animationDelay: (-(i * 20)) + 's'
        }} />
      ))}
      {drops && drops.map((_, i) => (
        <span key={'d' + i} className="sky-drop" style={{
          left: ((i * 3.6) % 100) + '%', height: (12 + (i % 4) * 6) + 'px',
          animationDuration: (0.9 + (i % 6) * 0.15) + 's', animationDelay: ((i % 10) * 0.2) + 's'
        }} />
      ))}
      {flakes && flakes.map((_, i) => (
        <span key={'f' + i} className="sky-drop" style={{
          left: ((i * 3.3) % 100) + '%', width: 6, height: 6, borderRadius: '50%',
          background: 'rgba(255,255,255,.85)', animationDuration: (5 + (i % 6)) + 's', animationDelay: ((i % 8) * 0.6) + 's'
        }} />
      ))}
      {kind === 'storm' && <div className="sky-flash" />}
    </div>
  );
}

export default function WeatherView({ cfg, orientation }: { cfg: SceneConfig; orientation: Orientation }) {
  const [data, setData] = useState<WeatherData | null>(null);
  const [err, setErr] = useState(false);
  const theme = cfg.weather_theme || 'padrao';

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const w = await fetchWeather(cfg.weather_mode || 'ip', cfg.weather_city || '');
        if (alive) { setData(w); setErr(false); }
      } catch { if (alive) setErr(true); }
    }
    load();
    const iv = setInterval(load, 10 * 60 * 1000);
    return () => { alive = false; clearInterval(iv); };
  }, [cfg.weather_mode, cfg.weather_city]);

  if (!data) {
    return (
      <div style={{ position: 'absolute', inset: 0, background: cfg.bg || 'linear-gradient(160deg,#0F172A,#064E3B)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: '#9CA3AF' }}>
        <div className="spin" />
        {err ? 'Clima indisponível - tentando novamente' : 'Carregando clima...'}
      </div>
    );
  }

  // tema minimalista: so temperatura e icone grande
  if (theme === 'minimalista') {
    return (
      <div className="wv-root" style={{ background: cfg.bg || 'linear-gradient(180deg,#0F172A 0%,#0B1220 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div key={data.updated_at} className="wv-data-in" style={{ textAlign: 'center', color: '#fff' }}>
          {wmoIcon(data.code, 210)}
          <div style={{ fontSize: '22vmin', fontWeight: 900, lineHeight: 1.05 }}>{data.temp}°C</div>
          <div style={{ fontSize: '4vmin', color: '#9CA3AF' }}>{data.city}</div>
        </div>
      </div>
    );
  }

  const sky = theme === 'ceu';
  const detailed = theme === 'detalhado';
  const kind = wmoKind(data.code) as SkyKind;
  const night = !data.isDay;

  return (
    <div className="wv-root" style={sky ? { background: '#0B1220' } : { background: cfg.bg || 'linear-gradient(160deg,#0F172A,#064E3B)' }}>
      {sky && <SkyLayer kind={kind} night={night} />}
      <div
        key={data.updated_at}
        className="wv wv-data-in"
        style={sky ? { textShadow: '0 2px 14px rgba(0,0,0,.55)' } : undefined}
      >
        <div className="wv-main">
          <div style={{ display: 'flex', alignItems: 'center', gap: '3vmin' }}>
            {wmoIcon(data.code, detailed ? 180 : 160)}
            <div>
              <div className="wv-city">{data.city}</div>
              <div className="wv-desc">{wmoDesc(data.code)}</div>
              <div className="wv-temp">{data.temp}°C</div>
            </div>
          </div>
          <div className="wv-side" style={detailed ? { display: 'grid', gridTemplateColumns: 'auto auto', gap: '1.6vmin 5vmin' } : undefined}>
            <div>Sensação: <b>{data.feels}°C</b></div>
            <div>Mínima: <b>{data.min}°C</b>  Máxima: <b>{data.max}°C</b></div>
            <div>Umidade: <b>{data.humidity}%</b></div>
            <div>Vento: <b>{data.wind} km/h</b></div>
            {detailed && <div>Condição: <b>{wmoDesc(data.code)}</b></div>}
            {detailed && <div>Atualizado: <b>{new Date(data.updated_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</b></div>}
          </div>
        </div>
        <div className="wv-fore">
          {data.daily.map((d, i) => (
            <div className="wv-day" key={d.date} style={sky ? { background: 'rgba(255,255,255,.16)' } : undefined}>
              <div>{new Date(d.date + 'T12:00:00').toLocaleDateString('pt-BR', detailed ? { weekday: 'long', day: '2-digit', month: 'short' } : { weekday: 'short' })}</div>
              {wmoIcon(d.code, 56)}
              <div><b>{d.max}°</b> / {d.min}°</div>
              {detailed
                ? <div style={{ fontSize: '1.6vmin', color: '#CBD5E1' }}>{wmoDesc(d.code)}</div>
                : <div style={{ fontSize: '1.6vmin', color: '#9CA3AF' }}>{i === 0 ? 'Hoje' : wmoDesc(d.code)}</div>}
            </div>
          ))}
        </div>
        {cfg.weather_show_clock !== false && (
          <div className="wv-clockline">
            <ClockView size={7} />
          </div>
        )}
      </div>
    </div>
  );
}
