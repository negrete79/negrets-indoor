export function ytId(url: string): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?.*v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(url.trim())) return url.trim();
  return null;
}

async function jsonFetch(url: string, timeout = 10000): Promise<any> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('http ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

export interface YtMeta { title: string; thumbnail: string }

export async function ytMeta(id: string): Promise<YtMeta> {
  const watch = `https://www.youtube.com/watch?v=${id}`;
  try {
    const d = await jsonFetch(`https://noembed.com/embed?url=${encodeURIComponent(watch)}`);
    if (d && d.title) return { title: d.title, thumbnail: d.thumbnail_url || '' };
  } catch { /* fallback */ }
  try {
    const d = await jsonFetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(`https://www.youtube.com/oembed?url=${encodeURIComponent(watch)}&format=json`)}`);
    if (d && d.title) return { title: d.title, thumbnail: d.thumbnail_url || '' };
  } catch { /* fallback */ }
  return { title: '', thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
}

let ytLoader: Promise<any> | null = null;

export function loadYT(): Promise<any> {
  if ((window as any).YT?.Player) return Promise.resolve((window as any).YT);
  if (ytLoader) return ytLoader;
  ytLoader = new Promise((resolve, reject) => {
    const prev = (window as any).onYouTubeIframeAPIReady;
    (window as any).onYouTubeIframeAPIReady = () => { prev?.(); resolve((window as any).YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => reject(new Error('Falha ao carregar a API do YouTube'));
    document.head.appendChild(s);
    setTimeout(() => {
      if ((window as any).YT?.Player) resolve((window as any).YT);
      else reject(new Error('Tempo esgotado ao carregar a API do YouTube'));
    }, 15000);
  });
  return ytLoader;
}

// Descobre a duracao do video automaticamente com um player oculto.
export async function ytDuration(id: string): Promise<number> {
  const YT = await loadYT();
  return new Promise((resolve) => {
    let player: any = null;
    let settled = false;
    const done = (d: number) => {
      if (settled) return;
      settled = true;
      try { player?.destroy(); } catch { /* ignore */ }
      clearInterval(watch);
      resolve(d);
    };
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-9999px;top:0;width:160px;height:90px;';
    document.body.appendChild(host);
    let started = false;
    const watch = setInterval(() => {
      try {
        const d = player?.getDuration?.();
        if (d && d > 0 && started) done(Math.round(d));
      } catch { /* aguardando */ }
    }, 500);
    try {
      player = new YT.Player(host, {
        videoId: id,
        width: 160,
        height: 90,
        playerVars: { autoplay: 1, mute: 1, controls: 0, playsinline: 1 },
        events: {
          onReady: (e: any) => { try { e.target.mute(); e.target.playVideo(); } catch { /* ignore */ } },
          onStateChange: (e: any) => {
            if (e.data === (window as any).YT.PlayerState.PLAYING) {
              started = true;
              const d = e.target.getDuration();
              if (d > 0) done(Math.round(d));
            }
          },
          onError: () => done(0)
        }
      });
    } catch { done(0); }
    setTimeout(() => done(0), 14000);
  });
}
