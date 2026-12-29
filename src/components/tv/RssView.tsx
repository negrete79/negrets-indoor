import { useEffect, useRef, useState } from 'react';
import { SceneConfig, RssItem } from '../../lib/types';
import { fetchRss } from '../../lib/rss';

export default function RssView({ cfg, onEnded }: { cfg: SceneConfig; onEnded?: () => void }) {
  const [items, setItems] = useState<RssItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const gotRef = useRef(false);
  const ivRef = useRef<any>(null);

  useEffect(() => {
    if (!cfg.rss_url) return;
    let alive = true;
    async function load() {
      try {
        const it = await fetchRss(cfg.rss_url!);
        if (alive && it.length) {
          setItems(it);
          setIdx((i) => i % it.length);
          setFailed(false);
          gotRef.current = true;
          // conseguiu carregar: diminui o ritmo para a cada 10 minutos
          clearInterval(ivRef.current);
          ivRef.current = setInterval(load, 600000);
        }
      } catch {
        if (alive) setFailed(true); // mostra o que tiver (cache); o retry continua rodando
      }
    }
    load();
    ivRef.current = setInterval(load, 60000); // tenta de novo em segundo plano ate conseguir
    return () => { alive = false; clearInterval(ivRef.current); };
  }, [cfg.rss_url]);

  useEffect(() => {
    if (items.length < 2) return;
    const rot = Math.max(3, cfg.rss_rotate ?? 12) * 1000;
    const t = setInterval(() => setIdx((i) => (i + 1) % items.length), rot);
    return () => clearInterval(t);
  }, [items.length, cfg.rss_rotate]);

  // nao pode travar a playlist: sem manchetes em 8s, avanca a cena
  useEffect(() => {
    if (!onEnded) return;
    const t = setTimeout(() => { if (!gotRef.current) onEnded(); }, 8000);
    return () => clearTimeout(t);
  }, [onEnded]);

  const item = items[idx];

  return (
    <div style={{ position: 'absolute', inset: 0, background: cfg.bg || '#0B1220', overflow: 'hidden' }}>
      {!item ? (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: '#9CA3AF' }}>
          {!failed && <div className="spin" />}
          {failed
            ? 'Notícias temporariamente indisponíveis - tentando novamente em segundo plano'
            : 'Carregando notícias...'}
        </div>
      ) : (
        <div className="rv">
          <div className="rv-img" style={item.image ? { backgroundImage: `url(${item.image})` } : { background: 'linear-gradient(135deg,#064E3B,#0F172A)' }} />
          <div className="rv-body">
            <div className="rv-src">{cfg.rss_label || item.source || 'Notícias'}</div>
            <div className="rv-headline" key={idx} style={{ animation: 'inFade .6s ease both' }}>{item.title}</div>
            <div style={{ fontSize: '2vmin', color: '#6B7280' }}>{idx + 1} de {items.length}</div>
          </div>
        </div>
      )}
    </div>
  );
}
