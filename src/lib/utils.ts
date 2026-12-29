export function cls(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

// ---------- Link publico das TVs ----------

// Dominio de PRODUCAO para montar os links das TVs.
// NUNCA usar window.location.origin: o painel pode estar aberto no dominio de
// pre-visualizacao da Vercel (negrets-indoor-xxxx-....vercel.app), que e outro
// ambiente. A TV precisa abrir no dominio de producao.
const ENV_PUBLIC_URL = String((import.meta as any).env?.VITE_PUBLIC_URL || '').trim();
const FIXED_PRODUCTION_URL = 'https://negrets-indoor.vercel.app';

export const PUBLIC_URL: string = (ENV_PUBLIC_URL || FIXED_PRODUCTION_URL).replace(/\/+$/, '');

export function tvLink(code: string): string {
  return `${PUBLIC_URL}/#/tv/${code}`;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function timeAgo(iso?: string | null): string {
  if (!iso) return 'nunca';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0) return 'agora';
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s atrás`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}min atrás`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h atrás`;
  return `${Math.floor(h / 24)}d atrás`;
}

export function isOnline(iso?: string | null): boolean {
  if (!iso) return false;
  return Date.now() - new Date(iso).getTime() < 90_000;
}

export function fmtDate(d: Date): string {
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
}

export function hexToRgba(hex: string, opacity: number): string {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16) || 0;
  const g = parseInt(h.slice(2, 4), 16) || 0;
  const b = parseInt(h.slice(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${clamp(opacity / 100, 0, 1)})`;
}

export function filterCss(f?: { brightness: number; contrast: number; saturate: number; blur: number; grayscale: number; sepia: number }): string {
  if (!f) return 'none';
  return `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturate}%) blur(${f.blur}px) grayscale(${f.grayscale}%) sepia(${f.sepia}%)`;
}

export function ytThumb(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function fmtWhats(w: string): string {
  return w.replace(/\D/g, '');
}

export function copyText(t: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(t);
  return new Promise((res) => {
    const ta = document.createElement('textarea');
    ta.value = t;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    res();
  });
}
