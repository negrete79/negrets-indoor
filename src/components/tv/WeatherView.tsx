import { useEffect, useState } from 'react';
import { SceneConfig, WeatherData, Orientation } from '../../lib/types';
import { fetchWeather, wmoDesc, wmoIcon } from '../../lib/weather';
import { ClockView } from './ClockView';

export default function WeatherView({ cfg, orientation }: { cfg: SceneConfig; orientation: Orientation }) {
  const [data, setData] = useState<WeatherData | null>(null);
  const [err, setErr] = useState(false);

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

  return (
    <div style={{ position: 'absolute', inset: 0, background: cfg.bg || 'linear-gradient(160deg,#0F172A,#064E3B)', overflow: 'hidden' }}>
      {!data ? (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: '#9CA3AF' }}>
          <div className="spin" />
          {err ? 'Clima indisponível - tentando novamente' : 'Carregando clima...'}
        </div>
      ) : (
        <div className="wv" style={{ flexDirection: orientation === 'portrait' ? 'column' : 'column' }}>
          <div className="wv-main">
            <div style={{ display: 'flex', alignItems: 'center', gap: '3vmin' }}>
              {wmoIcon(data.code, 160)}
              <div>
                <div className="wv-city">{data.city}</div>
                <div className="wv-desc">{wmoDesc(data.code)}</div>
                <div className="wv-temp">{data.temp}°C</div>
              </div>
            </div>
            <div className="wv-side">
              <div>Sensação: <b>{data.feels}°C</b></div>
              <div>Mínima: <b>{data.min}°C</b>  Máxima: <b>{data.max}°C</b></div>
              <div>Umidade: <b>{data.humidity}%</b></div>
              <div>Vento: <b>{data.wind} km/h</b></div>
            </div>
          </div>
          <div className="wv-fore">
            {data.daily.map((d, i) => (
              <div className="wv-day" key={d.date}>
                <div>{new Date(d.date + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' })}</div>
                {wmoIcon(d.code, 56)}
                <div><b>{d.max}°</b> / {d.min}°</div>
                <div style={{ fontSize: '1.6vmin', color: '#9CA3AF' }}>{i === 0 ? 'Hoje' : wmoDesc(d.code)}</div>
              </div>
            ))}
          </div>
          {cfg.weather_show_clock !== false && (
            <div className="wv-clockline">
              <ClockView size={7} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
