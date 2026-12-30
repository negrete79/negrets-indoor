// Zona lateral da TV (esquerda/direita em horizontal; faixa topo/rodape em
// vertical). Conteudo configuravel no painel: relógio, clima resumido, logo
// ou texto. Sem blur, fundo solido semi-transparente.

import { useEffect, useState } from 'react';
import { PlaylistSide, SceneConfig, WeatherData } from '../../lib/types';
import { fetchWeather, wmoIcon } from '../../lib/weather';
import { ClockView } from './ClockView';

function SideWeather({ cfg, vertical }: { cfg?: SceneConfig; vertical: boolean }) {
  const [w, setW] = useState<WeatherData | null>(null);
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const d = await fetchWeather(cfg?.weather_mode || 'ip', cfg?.weather_city || '');
        if (alive) setW(d);
      } catch (e: any) { console.error('[TV] clima da lateral falhou:', e?.message || e); }
    }
    load();
    const iv = setInterval(load, 15 * 60 * 1000);
    return () => { alive = false; clearInterval(iv); };
  }, [cfg?.weather_mode, cfg?.weather_city]);

  if (!w) return <div className="pw-ct" style={{ color: 'rgba(255,255,255,.6)' }}>Clima...</div>;
  return (
    <div className={vertical ? 'sw' : 'sw row'}>
      {wmoIcon(w.code, vertical ? 64 : 52)}
      <div className="sw-temp">{w.temp}°</div>
      <div className="sw-city">{w.city.split(',')[0]}</div>
      <div className="sw-mm">{w.min}° / {w.max}°</div>
    </div>
  );
}

export default function SideLayer({ side, weatherCfg, orientation }: {
  side: PlaylistSide; weatherCfg?: SceneConfig; orientation: 'landscape' | 'portrait';
}) {
  const type = side.type || 'none';
  const vertical = orientation === 'landscape';
  return (
    <div className={'tv-side-inner ' + (vertical ? 'v' : 'h')}>
      {type === 'clock' && <ClockView size={vertical ? 4.6 : 3.6} />}
      {type === 'weather' && <SideWeather cfg={weatherCfg} vertical={vertical} />}
      {type === 'logo' && (side.logo_url
        ? <img src={side.logo_url} alt="" style={{ maxHeight: '70%', maxWidth: '90%', objectFit: 'contain' }} />
        : <div className="pw-ct" style={{ color: 'rgba(255,255,255,.6)' }}>Sem logo</div>)}
      {type === 'text' && <div className="side-text">{side.text || ''}</div>}
    </div>
  );
}
