import { useEffect, useRef, useState } from 'react';
import { SceneConfig } from '../../lib/types';
import { clamp } from '../../lib/utils';

function hostOf(url: string): string {
  try { return new URL(url).hostname; } catch { return url; }
}

export default function SiteView({ cfg }: { cfg: SceneConfig }) {
  const url = (cfg.site_url || '').trim();
  const zoom = clamp(cfg.site_zoom ?? 100, 50, 150) / 100;
  const scrollOn = !!cfg.site_scroll;
  const speed = clamp(cfg.site_scroll_speed ?? 40, 10, 150); // px/s na tela
  const pages = scrollOn ? 4 : 1; // altura virtual da pagina (em telas)
  const [reloadN, setReloadN] = useState(0);
  const [blocked, setBlocked] = useState<{ reason: string } | null>(null);
  const [qrFail, setQrFail] = useState(false);
  const panRef = useRef<HTMLDivElement | null>(null);

  // atualizacao periodica opcional (a cada X minutos)
  useEffect(() => {
    if (!cfg.site_refresh_min || cfg.site_refresh_min <= 0) return;
    const iv = setInterval(() => setReloadN((n) => n + 1), cfg.site_refresh_min * 60000);
    return () => clearInterval(iv);
  }, [cfg.site_refresh_min]);

  // verificacao de incorporacao via funcao propria (X-Frame-Options / CSP)
  useEffect(() => {
    if (!url) return;
    let alive = true;
    setBlocked(null);
    setQrFail(false);
    fetch('/api/checkframe?url=' + encodeURIComponent(url))
      .then((r) => r.json())
      .then((d) => { if (alive && d && d.blocked) setBlocked({ reason: d.reason || 'site bloqueia incorporação' }); })
      .catch(() => { /* sem verificacao: deixa o iframe tentar */ });
    return () => { alive = false; };
  }, [url, reloadN]);

  // rolagem automatica devagar (pan de cima para baixo e volta, em loop)
  useEffect(() => {
    const el = panRef.current;
    if (!scrollOn || !el || pages < 2) return;
    let raf = 0;
    let t0 = 0;
    const step = (ts: number) => {
      if (!t0) t0 = ts;
      const dist = window.innerHeight / zoom; // distancia em unidades locais (pre-escala)
      const cycle = (dist * (pages - 1) * 2) / (speed / zoom); // vai e volta
      const half = cycle / 2;
      const p = ((ts - t0) / 1000) % cycle;
      const y = p <= half ? (p / half) * dist : ((cycle - p) / half) * dist;
      el.style.transform = `scale(${zoom}) translateY(${-y}px)`;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [scrollOn, speed, zoom, pages, reloadN]);

  if (!url) return <div className="zl-empty">Configure o link do site no painel</div>;

  // site bloqueia incorporacao: aviso bonito com QR code; a cena avanca no
  // tempo normal configurado (o timer do TVPlayer continua valendo)
  if (blocked) {
    return (
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at center,#14532d 0%,#0B1220 80%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="site-warn">
          <div className="site-warn-host">{hostOf(url)}</div>
          <div className="site-warn-msg">Este site não permite ser exibido dentro de outras telas.</div>
          {blocked.reason && <div className="site-warn-reason">Motivo: {blocked.reason}</div>}
          {!qrFail && (
            <img className="site-qr" alt="QR code do link"
              src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(url)}`}
              onError={() => setQrFail(true)} />
          )}
          {qrFail && <div className="site-warn-url">{url}</div>}
          <div className="site-warn-hint">Aponte a câmera do celular para o QR code para abrir o site.</div>
        </div>
      </div>
    );
  }

  return (
    <div key={reloadN} style={{ position: 'absolute', inset: 0, background: cfg.bg || '#FFFFFF', overflow: 'hidden' }}>
      <div
        ref={panRef}
        style={{
          width: `${100 / zoom}%`,
          height: `${(pages * 100) / zoom}%`,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left'
        }}
      >
        <iframe
          title="site"
          src={url}
          style={{ width: '100%', height: '100%', border: '0', background: '#fff' }}
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  );
}
