import { RssItem } from './types';

// Proxy PROPRIO na Vercel (api/rss.js) e a primeira e principal tentativa.
// allorigins e corsproxy.io removidos (morriam/travavam). Cada tentativa tem
// 6s de limite com AbortController (compativel com navegadores antigos).
const PROXIES: Array<{ name: string; wrap: (u: string) => string }> = [
  { name: 'proxy interno', wrap: (u) => `/api/rss?url=${encodeURIComponent(u)}` },
  { name: 'direta', wrap: (u) => u },
  { name: 'codetabs', wrap: (u) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}` }
];

const FEED_TIMEOUT = 6000;

function abortError(e: any): boolean {
  return e && (e.name === 'AbortError' || e.name === 'TimeoutError');
}

async function fetchText(url: string): Promise<string> {
  const errors: string[] = [];
  for (const p of PROXIES) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), FEED_TIMEOUT);
    try {
      const r = await fetch(p.wrap(url), { signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text();
      if (!txt || !(txt.includes('<rss') || txt.includes('<feed') || txt.includes('<?xml') || txt.includes('<item'))) {
        throw new Error('resposta não é um feed válido');
      }
      return txt;
    } catch (e: any) {
      const msg = abortError(e) ? `sem resposta em ${FEED_TIMEOUT / 1000}s` : (e.message || 'falhou');
      errors.push(`${p.name}: ${msg}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(errors.join(' | '));
}

function tagText(el: Element, names: string[]): string {
  for (const n of names) {
    const found = el.getElementsByTagName(n)[0];
    if (found?.textContent?.trim()) return found.textContent.trim();
  }
  return '';
}

function firstImage(el: Element): string {
  const media = el.getElementsByTagName('media:content')[0] || el.getElementsByTagName('media:thumbnail')[0];
  const mu = media?.getAttribute('url');
  if (mu) return mu;
  const enc = el.getElementsByTagName('enclosure')[0];
  if (enc?.getAttribute('type')?.startsWith('image') && enc.getAttribute('url')) return enc.getAttribute('url')!;
  const html = tagText(el, ['content:encoded', 'description', 'summary']);
  const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (m) return m[1];
  return '';
}

function parseFeed(xml: string): RssItem[] {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const channelTitle = doc.querySelector('channel > title')?.textContent?.trim()
    || doc.querySelector('feed > title')?.textContent?.trim() || '';
  const nodes = [...doc.getElementsByTagName('item'), ...doc.getElementsByTagName('entry')];
  const items: RssItem[] = [];
  for (const el of nodes.slice(0, 25)) {
    const title = tagText(el, ['title']);
    if (!title) continue;
    let link = tagText(el, ['link']);
    if (!link) {
      const l = el.getElementsByTagName('link')[0];
      link = l?.getAttribute('href') || '';
    }
    items.push({ title, link, image: firstImage(el), source: channelTitle, date: tagText(el, ['pubDate', 'published', 'updated']) });
  }
  return items;
}

// ---------------- cache local (ultima boa resposta) ----------------

const CACHE_KEY = 'negrets_rss_cache_v1';

function readCache(): Record<string, { items: RssItem[]; ts: number }> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {};
  } catch { return {}; }
}

function writeCache(url: string, items: RssItem[]) {
  try {
    const c = readCache();
    c[url] = { items: items.slice(0, 12), ts: Date.now() };
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch { /* cache e best-effort */ }
}

function cachedFor(url: string): RssItem[] {
  const e = readCache()[url];
  return e ? e.items : [];
}

function latestCached(limit: number): RssItem[] {
  const c = readCache();
  const urls = Object.keys(c).sort((a, b) => (c[b].ts || 0) - (c[a].ts || 0));
  const out: RssItem[] = [];
  for (const u of urls) { out.push(...c[u].items); if (out.length >= limit) break; }
  return out.slice(0, limit);
}

export function splitFeeds(urlsParam: string): string[] {
  return (urlsParam || '').split(';').map((s) => s.trim()).filter(Boolean);
}

const PER_FEED = 4;

// Busca varios feeds (separados por ";") em paralelo, ate 4 manchetes de cada,
// misturadas em round-robin. Feed que falha usa o cache local; so falha de
// verdade se todos falharem e nao houver cache.
export async function fetchRss(urlsParam: string): Promise<RssItem[]> {
  const feeds = splitFeeds(urlsParam);
  if (!feeds.length) throw new Error('Nenhum feed configurado');

  const results = await Promise.all(feeds.map(async (u) => {
    try {
      const xml = await fetchText(u);
      const items = parseFeed(xml).slice(0, PER_FEED);
      if (items.length) writeCache(u, items);
      return items;
    } catch {
      return cachedFor(u); // este feed falhou; os outros continuam
    }
  }));

  const out: RssItem[] = [];
  const maxLen = results.reduce((m, r) => Math.max(m, r.length), 0);
  for (let i = 0; i < maxLen; i++) {
    for (const r of results) if (r[i]) out.push(r[i]);
  }
  if (out.length) return out;

  const cached = latestCached(25);
  if (cached.length) return cached;
  throw new Error('Nenhum feed respondeu (proxy interno, direta e codetabs falharam)');
}

// Diagnostico para o botao "Testar feed": erro real de cada feed/tentativa.
export async function testRss(urlsParam: string): Promise<Array<{ url: string; ok: boolean; count: number; error: string }>> {
  const feeds = splitFeeds(urlsParam);
  if (!feeds.length) return [{ url: '', ok: false, count: 0, error: 'Nenhum feed configurado' }];
  return Promise.all(feeds.map(async (u) => {
    try {
      const xml = await fetchText(u);
      const items = parseFeed(xml);
      if (!items.length) return { url: u, ok: false, count: 0, error: 'feed carregou mas não tem manchetes' };
      return { url: u, ok: true, count: items.length, error: '' };
    } catch (e: any) {
      return { url: u, ok: false, count: 0, error: e.message || 'falhou' };
    }
  }));
}
