import { useEffect, useState } from 'react';
import { SceneConfig, WeatherData, Orientation } from '../../lib/types';
import { fetchWeather, wmoDesc, wmoKind, wmoIcon } from '../../lib/weather';
import { ClockView } from './ClockView';
import { SkyLayer, NightLayer, AuroraLayer, SeaLayer, SkyKind } from './SkyLayers';
import PremiumWeather from './PremiumWeather';

export default function WeatherView({ cfg, orientation }: { cfg: SceneConfig; orientation: Orientation }) {
  const [data, setData] = useState<WeatherData | null>(null);
  const [err, setErr] = useState(false);
  const [imgFail, setImgFail] = useState(false);
  const theme = cfg.weather_theme || 'padrao';

  useEffect(() => { setImgFail(false); }, [cfg.weather_bg_image]);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const w = await fetchWeather(cfg.weather_mode || 'ip', cfg.weather_city || '');
        if (alive) { setData(w); setErr(false); }
      } catch (e: any) {
        console.error('[TV] clima falhou:', e?.message || e);
        if (alive) setErr(true);
      }
    }
    load();
    const iv = setInterval(load, 15 * 60 * 1000);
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

  const kind = wmoKind(data.code) as SkyKind;
  const night = !data.isDay;
  const animated = theme === 'ceu' || theme === 'noite' || theme === 'aurora' || theme === 'ondas';
  const detailed = theme === 'detalhado';
  const bgImg = (cfg.weather_bg_image || '').trim();

  // tema PADRAO: layout premium estilo widget Windows 11
  if (theme === 'padrao') {
    const showImg = !!bgImg && !imgFail;
    return (
      <div className="wv-root" style={{ background: '#0A1428' }}>
        {showImg && (
          <img
            src={bgImg}
            alt=""
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', zIndex: 0 }}
            onError={() => setImgFail(true)}
          />
        )}
        {showImg && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.18)', zIndex: 1 }} />}
        <PremiumWeather data={data} night={night} kind={kind} orientation={orientation} cfg={cfg} showScenery={!showImg} />
      </div>
    );
  }

  let sky: JSX.Element | null = null;
  if (!bgImg) {
    if (theme === 'ceu') sky = night ? <NightLayer kind={kind} /> : <SkyLayer kind={kind} />;
    else if (theme === 'noite') sky = <NightLayer kind={kind} always />;
    else if (theme === 'aurora') sky = <AuroraLayer />;
    else if (theme === 'ondas') sky = <SeaLayer night={night} />;
  }

  return (
    <div className="wv-root" style={bgImg
      ? { background: '#000' }
      : (animated ? { background: '#0B1220' } : { background: cfg.bg || 'linear-gradient(160deg,#0F172A,#064E3B)' })}>
      {bgImg && (
        <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${bgImg})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
      )}
      {sky}
      <div
        key={data.updated_at}
        className="wv wv-data-in"
        style={(animated || !!bgImg) ? { textShadow: '0 2px 14px rgba(0,0,0,.6)' } : undefined}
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
            <div className="wv-day" key={d.date} style={(animated || !!bgImg) ? { background: 'rgba(10,20,38,.55)' } : undefined}>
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
