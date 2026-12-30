import { WeatherData, WeatherDay, WeatherHour } from './types';

export interface Coords { lat: number; lon: number; city: string }

const WMO: Record<number, string> = {
  0: 'Céu limpo', 1: 'Predomínio de sol', 2: 'Parcialmente nublado', 3: 'Nublado',
  45: 'Nevoeiro', 48: 'Nevoeiro com geada',
  51: 'Garoa fraca', 53: 'Garoa', 55: 'Garoa forte',
  56: 'Garoa com geada', 57: 'Garoa forte com geada',
  61: 'Chuva fraca', 63: 'Chuva', 65: 'Chuva forte',
  66: 'Chuva com geada', 67: 'Chuva forte com geada',
  71: 'Neve fraca', 73: 'Neve', 75: 'Neve forte', 77: 'Grãos de neve',
  80: 'Pancadas fracas', 81: 'Pancadas de chuva', 82: 'Pancadas fortes',
  85: 'Pancadas de neve', 86: 'Pancadas de neve fortes',
  95: 'Trovoadas', 96: 'Trovoadas com granizo', 99: 'Trovoadas com granizo forte'
};

export function wmoDesc(code: number): string {
  return WMO[code] || 'Tempo instável';
}

export function wmoKind(code: number): string {
  if (code === 0 || code === 1) return 'sun';
  if (code === 2 || code === 3 || code === 45 || code === 48) return 'cloud';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloud';
}

export function wmoIcon(code: number, size = 64): JSX.Element {
  const k = wmoKind(code);
  const s = size;
  if (k === 'sun') return (
    <svg width={s} height={s} viewBox="0 0 64 64"><circle cx="32" cy="32" r="14" fill="#FBBF24" />{[...Array(8)].map((_, i) => { const a = (i * Math.PI) / 4; return <line key={i} x1={32 + Math.cos(a) * 19} y1={32 + Math.sin(a) * 19} x2={32 + Math.cos(a) * 26} y2={32 + Math.sin(a) * 26} stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />; })}</svg>
  );
  if (k === 'rain') return (
    <svg width={s} height={s} viewBox="0 0 64 64"><path d="M20 34a10 10 0 0 1 1-19.9A13 13 0 0 1 46 18a9 9 0 0 1 1 17z" fill="#94A3B8" /><line x1="24" y1="42" x2="21" y2="52" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" /><line x1="34" y1="42" x2="31" y2="52" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" /><line x1="44" y1="42" x2="41" y2="52" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" /></svg>
  );
  if (k === 'snow') return (
    <svg width={s} height={s} viewBox="0 0 64 64"><path d="M20 32a10 10 0 0 1 1-19.9A13 13 0 0 1 46 16a9 9 0 0 1 1 17z" fill="#94A3B8" />{[20, 32, 44].map((x, i) => <circle key={i} cx={x} cy={46 + (i % 2) * 5} r="3.5" fill="#E0F2FE" />)}</svg>
  );
  if (k === 'storm') return (
    <svg width={s} height={s} viewBox="0 0 64 64"><path d="M20 32a10 10 0 0 1 1-19.9A13 13 0 0 1 46 16a9 9 0 0 1 1 17z" fill="#64748B" /><path d="M32 36l-7 12h6l-4 11 12-15h-7l5-8z" fill="#FACC15" /></svg>
  );
  return (
    <svg width={s} height={s} viewBox="0 0 64 64"><path d="M20 36a11 11 0 0 1 1-21.9A14 14 0 0 1 47 19a10 10 0 0 1 1 18z" fill="#94A3B8" /><circle cx="18" cy="20" r="8" fill="#FBBF24" /></svg>
  );
}

async function jsonFetch(url: string, timeout = 12000): Promise<any> {
  // 3 tentativas com pausa em 429/5xx (limite de taxa da API e lentidao de TV)
  let lastErr: any = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error('http ' + r.status);
      return await r.json();
    } catch (e: any) {
      lastErr = e;
      const status = String(e?.message || '');
      if (status.includes('429') || status.includes('503') || status.includes('500')) {
        await new Promise((res) => setTimeout(res, 2500 * (attempt + 1)));
      } else {
        throw e; // erro definitivo (offline, abort) nao re-tenta
      }
    } finally { clearTimeout(t); }
  }
  throw lastErr;
}

export async function geocodeCity(name: string): Promise<Coords> {
  const d = await jsonFetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=pt&format=json`);
  const g = d?.results?.[0];
  if (!g) throw new Error('Cidade não encontrada');
  return { lat: g.latitude, lon: g.longitude, city: g.name + (g.admin1 ? ', ' + g.admin1 : '') };
}

export async function coordsByIP(): Promise<Coords> {
  try {
    const d = await jsonFetch('https://ipapi.co/json/');
    if (d && d.latitude) return { lat: d.latitude, lon: d.longitude, city: [d.city, d.region].filter(Boolean).join(', ') || 'Minha região' };
  } catch { /* proximo */ }
  const d2 = await jsonFetch('https://ipwho.is/');
  if (!d2 || d2.success === false) throw new Error('Não foi possível localizar por IP');
  return { lat: d2.latitude, lon: d2.longitude, city: [d2.city, d2.region].filter(Boolean).join(', ') || 'Minha região' };
}

export async function coordsByGPS(): Promise<Coords> {
  const pos = await new Promise<GeolocationPosition>((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('GPS indisponível'));
    navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000, maximumAge: 300000 });
  });
  return { lat: pos.coords.latitude, lon: pos.coords.longitude, city: 'Minha localização' };
}

export async function resolveCoords(mode: 'gps' | 'ip' | 'city', city: string): Promise<Coords> {
  if (mode === 'city' && city.trim()) return geocodeCity(city.trim());
  if (mode === 'gps') {
    try { return await coordsByGPS(); } catch { return coordsByIP(); }
  }
  return coordsByIP();
}

export async function fetchWeather(mode: 'gps' | 'ip' | 'city', city: string): Promise<WeatherData> {
  const c = await resolveCoords(mode, city);
  const d = await jsonFetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day` +
    `&hourly=temperature_2m,weather_code,precipitation_probability` +
    `&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset,uv_index_max,precipitation_probability_max` +
    `&forecast_days=5&timezone=auto`
  );
  const daily: WeatherDay[] = (d.daily?.time || []).map((t: string, i: number) => ({
    date: t,
    min: Math.round(d.daily.temperature_2m_min[i]),
    max: Math.round(d.daily.temperature_2m_max[i]),
    code: d.daily.weather_code[i]
  }));
  // proximas 7 horas a partir de agora (timezone local do local consultado)
  const nowMs = Date.now();
  const hourly: WeatherHour[] = [];
  const ht = d.hourly?.time || [];
  for (let i = 0; i < ht.length && hourly.length < 7; i++) {
    if (new Date(ht[i]).getTime() + 55 * 60000 >= nowMs) {
      hourly.push({
        time: ht[i],
        temp: Math.round(d.hourly.temperature_2m[i]),
        code: d.hourly.weather_code[i],
        pop: Math.round(d.hourly.precipitation_probability?.[i] ?? 0)
      });
    }
  }

  return {
    city: c.city,
    temp: Math.round(d.current.temperature_2m),
    feels: Math.round(d.current.apparent_temperature),
    min: daily[0]?.min ?? 0,
    max: daily[0]?.max ?? 0,
    humidity: Math.round(d.current.relative_humidity_2m),
    wind: Math.round(d.current.wind_speed_10m),
    code: d.current.weather_code,
    isDay: (d.current.is_day ?? 1) as number,
    daily,
    hourly,
    sunrise: d.daily?.sunrise?.[0] || '',
    sunset: d.daily?.sunset?.[0] || '',
    uv: Math.round(d.daily?.uv_index_max?.[0] ?? 0),
    pop: Math.round(d.daily?.precipitation_probability_max?.[0] ?? 0),
    updated_at: Date.now()
  };
}

export function weatherTickerText(w: WeatherData): string {
  const parts = [
    `${w.city}: ${w.temp}°C`,
    `Sensação ${w.feels}°C`,
    `Mín ${w.min}° Máx ${w.max}°`,
    `Umidade ${w.humidity}%`,
    `Vento ${w.wind} km/h`,
    wmoDesc(w.code)
  ];
  return parts.join('   |   ');
}
