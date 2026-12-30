// Tema PADRAO do clima, no estilo do widget de clima do Windows 11:
// paisagem de fundo, paineis de vidro translucidos, previsao por hora,
// metricas com icones e barras de intervalo na previsao semanal.

import { SceneConfig, WeatherData } from '../../lib/types';
import { wmoDesc, wmoIcon } from '../../lib/weather';
import { ClockView } from './ClockView';
import type { SkyKind } from './SkyLayers';

function fmtH(iso?: string): string {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function wdShort(date: string): string {
  return new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
}

function Stars({ count }: { count: number }) {
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <span key={'ps' + i} className="sky-star" style={{
          left: ((i * 37) % 100) + '%', top: ((i * 23) % 45) + '%',
          width: i % 9 === 0 ? 5 : 3, height: i % 9 === 0 ? 5 : 3,
          animationDuration: (1.8 + (i % 6)) + 's', animationDelay: ((i % 7) * 0.35) + 's'
        }} />
      ))}
    </>
  );
}

// Paisagem dinamica: muda com o clima atual e com dia/noite
function Scenery({ kind, night }: { kind: SkyKind; night: boolean }) {
  const SKY: Record<SkyKind, { day: string; night: string }> = {
    sun: { day: 'linear-gradient(180deg,#1C3A66 0%,#5E86AC 40%,#D9A46B 68%,#3E5B7E 100%)', night: 'linear-gradient(180deg,#060B18 0%,#0D1B30 55%,#16273F 100%)' },
    cloud: { day: 'linear-gradient(180deg,#41556E 0%,#8294A8 45%,#A7B4C2 75%,#3C4E63 100%)', night: 'linear-gradient(180deg,#05080F 0%,#0C1523 55%,#12203A 100%)' },
    rain: { day: 'linear-gradient(180deg,#232E40 0%,#3D4E66 45%,#54687F 75%,#1C2838 100%)', night: 'linear-gradient(180deg,#02060D 0%,#081120 55%,#0E1B2E 100%)' },
    snow: { day: 'linear-gradient(180deg,#5A7BA6 0%,#9FBDDC 45%,#D7E6F4 75%,#3D5A7C 100%)', night: 'linear-gradient(180deg,#040A16 0%,#0C1A2C 55%,#14243C 100%)' },
    storm: { day: 'linear-gradient(180deg,#0B0F1A 0%,#1B2436 45%,#2A3548 75%,#0A0F1A 100%)', night: 'linear-gradient(180deg,#01040A 0%,#050B14 55%,#0A1424 100%)' }
  };
  return (
    <div className="sky-layer" style={{ background: night ? SKY[kind].night : SKY[kind].day }}>
      {night && <Stars count={42} />}
      {night && <div className="sky-moon" style={{ left: '30%', top: '13%', width: '7vmin', height: '7vmin' }} />}
      {kind === 'storm' && <div className="sky-flash" />}
      {kind === 'rain' && [...Array(24)].map((_, i) => (
        <span key={'pr' + i} className="sky-drop" style={{
          left: ((i * 4.2) % 100) + '%', height: (10 + (i % 4) * 5) + 'px',
          animationDuration: (0.9 + (i % 6) * 0.15) + 's', animationDelay: ((i % 9) * 0.25) + 's'
        }} />
      ))}
      {/* nuvens suaves */}
      <div className="sky-cloud" style={{ top: '9%', left: '-6%', width: '30vmin', height: '7vmin', background: night ? 'rgba(120,140,170,.16)' : 'rgba(255,255,255,.32)', animationDuration: '70s' }} />
      <div className="sky-cloud" style={{ top: '20%', left: '30%', width: '36vmin', height: '8vmin', background: night ? 'rgba(120,140,170,.13)' : 'rgba(255,255,255,.24)', animationDuration: '95s', animationDelay: '-30s' }} />
      {/* montanhas */}
      <div className="sky-mount" style={{ left: '-5%', width: '55%', height: '17vmin', background: night ? '#0A1526' : '#2C3E56', clipPath: 'polygon(0 100%, 0 48%, 20% 20%, 38% 52%, 56% 14%, 74% 44%, 90% 26%, 100% 50%, 100% 100%)' }} />
      <div className="sky-mount" style={{ right: '-6%', width: '60%', height: '13vmin', background: night ? '#060D1C' : '#22334A', clipPath: 'polygon(0 100%, 0 55%, 18% 32%, 36% 60%, 55% 24%, 73% 55%, 89% 38%, 100% 58%, 100% 100%)' }} />
      {/* montanha central: preenche o horizonte */}
      <div className="sky-mount" style={{ left: '15%', width: '75%', height: '9vmin', background: night ? '#081121' : '#1D2C42', clipPath: 'polygon(0 100%, 0 60%, 25% 35%, 50% 55%, 75% 25%, 100% 55%, 100% 100%)' }} />
      {/* faixa de arvores */}
      <div className="pw-trees" style={{ background: night ? '#04080F' : '#16233A', height: '5vmin' }}>
        {[...Array(14)].map((_, i) => (
          <span key={'t' + i} style={{
            left: (i * 7.3) + '%', height: (2.6 + (i % 3) * 1.2) + 'vmin',
            clipPath: 'polygon(50% 0, 100% 100%, 0 100%)', background: 'inherit', width: '4%', position: 'absolute', bottom: 0
          }} />
        ))}
      </div>
      {/* lago */}
      <div className="pw-water">
        <div className="pw-water-hl" style={{ background: night ? 'linear-gradient(180deg, rgba(190,210,240,.14), transparent)' : 'linear-gradient(180deg, rgba(255,214,150,.28), transparent)' }} />
      </div>
    </div>
  );
}

const MoonIc = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 64 64"><path d="M40.6 6.2a26 26 0 1 0 17.2 44.4A27.3 27.3 0 0 1 40.6 6.2z" fill="#93C5FD" /></svg>
);

function iconFor(code: number, size: number, nightNow: boolean): JSX.Element {
  if (nightNow && (code === 0 || code === 1)) return <MoonIc s={size} />;
  return wmoIcon(code, size);
}

const MIcon = ({ d, extra }: { d: string; extra?: React.ReactNode }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#BFDBFE" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />{extra}
  </svg>
);

export default function PremiumWeather({ data, night, kind, orientation, cfg, showScenery = true }: {
  data: WeatherData; night: boolean; kind: SkyKind; orientation: 'landscape' | 'portrait'; cfg: SceneConfig; showScenery?: boolean;
}) {
  const hours = (data.hourly || []).slice(0, 7);
  const daily = data.daily || [];
  const weekMin = daily.length ? Math.min(...daily.map((d) => d.min || 0)) : 0;
  const weekMax = daily.length ? Math.max(...daily.map((d) => d.max || 0)) : 0;
  const span = Math.max(1, weekMax - weekMin);
  const updated = new Date(data.updated_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const sr = data.sunrise ? parseInt(data.sunrise.slice(11, 13), 10) : 6;
  const ss = data.sunset ? parseInt(data.sunset.slice(11, 13), 10) : 18;
  const isNightHour = (t: string) => {
    const h = parseInt(t.slice(11, 13), 10);
    return h < sr || h >= ss;
  };

  return (
    <>
      {showScenery && <Scenery kind={kind} night={night} />}
      <div className="pw wv-data-in" key={data.updated_at}>
        <div className="pw-top">
          <div className="pw-city">
            <div className="pw-cityname">{data.city}</div>
            <div className="pw-sub">Atualizado às {updated}</div>
          </div>
          <div className="pw-clockblock">
            <ClockView size={6} />
            {(data.sunrise || data.sunset) && (
              <div className="pw-sunline">Nascer do sol {fmtH(data.sunrise)}  |  Pôr do sol {fmtH(data.sunset)}</div>
            )}
          </div>
        </div>

        <div className="pw-mid">
          <div className="pw-now">
            {iconFor(data.code, 150, night)}
            <div className="pw-temp">{data.temp}°</div>
            <div className="pw-nowtext">
              <div className="pw-cond">{wmoDesc(data.code)}</div>
              <div className="pw-feels">Sensação: {data.feels}°</div>
            </div>
          </div>
          <div className="pw-metrics pw-glass">
            <div className="pw-metric">
              <MIcon d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" />
              <div className="pw-mtxt"><span className="pw-ml">Vento</span><span className="pw-mv">{data.wind} km/h</span></div>
            </div>
            <div className="pw-metric">
              <MIcon d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
              <div className="pw-mtxt"><span className="pw-ml">Umidade</span><span className="pw-mv">{data.humidity}%</span></div>
            </div>
            <div className="pw-metric">
              <MIcon d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25" extra={<><line x1="8" y1="19" x2="8" y2="22" /><line x1="12" y1="20" x2="12" y2="23" /><line x1="16" y1="19" x2="16" y2="22" /></>} />
              <div className="pw-mtxt"><span className="pw-ml">Chuva</span><span className="pw-mv">{data.pop ?? 0}%</span></div>
            </div>
            <div className="pw-metric">
              <MIcon d="M12 17v-2m0-4v-1M4.93 10.93l1.41 1.41M2 18h2m14 0h2M19.07 10.93l-1.41 1.41M22 22H2m16-12a6 6 0 0 1-12 0 6 6 0 0 1 12 0z" />
              <div className="pw-mtxt"><span className="pw-ml">UV</span><span className="pw-mv">{data.uv ?? 0}</span></div>
            </div>
          </div>
          <div className="pw-hourly pw-glass">
            <div className="pw-ct">PREVISÃO POR HORA</div>
            <div className="pw-hrow">
              {hours.map((h, i) => (
                <div className={'pw-hcell' + (i === 0 ? ' now' : '')} key={h.time}>
                  <div className="pw-hlabel">{i === 0 ? 'Agora' : h.time.slice(11, 16)}</div>
                  {iconFor(h.code, 46, night || isNightHour(h.time))}
                  <div className="pw-hval">{Math.round(h.temp)}°</div>
                  <div className="pw-hpop">{h.pop}%</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="pw-daily pw-glass">
          <div className="pw-ct">PREVISÃO DE {data.daily.length} DIAS</div>
          <div className="pw-drow">
            {(data.daily || []).map((d, i) => {
              const left = ((d.min - weekMin) / span) * 100;
              const width = Math.max(14, ((d.max - d.min) / span) * 100);
              return (
                <div className={'pw-dcell' + (i === 0 ? ' now' : '')} key={d.date}>
                  <div className="pw-hlabel">{i === 0 ? 'Hoje' : wdShort(d.date)}</div>
                  {wmoIcon(d.code, 50)}
                  <div className="pw-dval"><b>{d.max}°</b> / {d.min}°</div>
                  <div className="pw-range"><span style={{ left: left + '%', width: width + '%' }} /></div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
