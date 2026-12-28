import { RssItem } from './types';

const PROXIES = [
  (u: string) => u,
  (u: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
  (u: string) => `https://corsproxy.io/?url=${encodeURIComponent(u)}`,
  (u: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`
];

async function fetchText(url: string): Promise<string> {
  let lastErr: any = null;
  for (const p of PROXIES) {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 12000);
      const r = await fetch(p(url), { signal: ctl.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error('http ' + r.status);
      const txt = await r.text();
      if (txt && (txt.includes('<rss') || txt.includes('<feed') || txt.includes('<?xml') || txt.includes('<item'))) return txt;
      throw new Error('conteudo invalido');
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('Falha ao carregar RSS');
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

export async function fetchRss(feedUrl: string): Promise<RssItem[]> {
  const xml = await fetchText(feedUrl.trim());
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const channelTitle = doc.querySelector('channel > title')?.textContent?.trim() || doc.querySelector('feed > title')?.textContent?.trim() || '';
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
    items.push({
      title,
      link,
      image: firstImage(el),
      source: channelTitle,
      date: tagText(el, ['pubDate', 'published', 'updated'])
    });
  }
  return items;
}
