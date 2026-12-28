import { useEffect, useState } from 'react';
import { Ticker, WeatherData, RssItem } from '../../lib/types';
import { supabase } from '../../lib/supabase';
import { fetchWeather, weatherTickerText } from '../../lib/weather';
import { fetchRss } from '../../lib/rss';

export default function TickerView({ ticker, playlistId }: { ticker: Ticker; playlistId: string }) {
  const [text, setText] = useState(ticker.text || '');
  const [len, setLen] = useState(40);

  // conteudo conforme a fonte
  useEffect(() => {
    let alive = true;
    if (ticker.source === 'manual') {
      setText(ticker.text || '');
      setLen((ticker.text || '').length || 40);
      return;
    }
    async function load() {
      try {
        if (ticker.source === 'weather') {
          // usa a mesma cidade das cenas de clima da playlist, se existirem
          const { data: ws } = await supabase.from('scenes').select('config').eq('playlist_id', playlistId).eq('type', 'weather').limit(1);
          const wc: any = ws?.[0]?.config || {};
          const w: WeatherData = await fetchWeather(wc.weather_mode || 'ip', wc.weather_city || '');
          if (alive) { setText(weatherTickerText(w)); setLen(120); }
        } else if (ticker.source === 'rss') {
          const feedUrl = (ticker.text || '').trim();
          if (!feedUrl) { if (alive) setText('Configure o link RSS do letreiro no painel'); return; }
          const items: RssItem[] = await fetchRss(feedUrl);
          if (alive && items.length) {
            const joined = items.slice(0, 12).map((i) => i.title).join(ticker.separator || '  •  ');
            setText(joined);
            setLen(joined.length);
          }
        }
      } catch {
        if (alive && ticker.source === 'rss') setText('Aguardando notícias...');
        if (alive && ticker.source === 'weather') setText('Aguardando clima...');
      }
    }
    load();
    const iv = setInterval(load, 10 * 60 * 1000);
    return () => { alive = false; clearInterval(iv); };
  }, [ticker.id, ticker.source, ticker.text, ticker.separator, playlistId]);

  if (!text) return null;

  const vertical = ticker.pos === 'left' || ticker.pos === 'right';
  const dir = ticker.direction;
  const isRev = dir === 'right' || dir === 'down';
  const duration = Math.max(10, (len * 0.5) / Math.max(20, ticker.speed) * 40);
  const sep = ticker.separator || '  •  ';
  const bgHex = ticker.bg_color || '#111827';
  const bgRgba = `rgba(${parseInt(bgHex.slice(1, 3), 16)},${parseInt(bgHex.slice(3, 5), 16)},${parseInt(bgHex.slice(5, 7), 16)},${(ticker.bg_opacity ?? 70) / 100})`;

  const textStyle: React.CSSProperties = {
    fontFamily: `'${ticker.font_family || 'Inter'}', sans-serif`,
    fontSize: ticker.font_size || 42,
    color: ticker.color || '#FFFFFF',
    fontWeight: 700,
    whiteSpace: vertical ? 'normal' : 'nowrap',
    writingMode: vertical ? 'horizontal-tb' : undefined
  };

  // bloco repetido para loop perfeito
  const chunk = (
    <span style={{ ...textStyle, display: 'inline-flex', alignItems: 'center' }}>
      {text}{sep}
    </span>
  );

  return (
    <div
      className={'tk-layer pos-' + ticker.pos + (ticker.overlay ? ' ov' : '')}
      style={{
        background: bgRgba,
        transform: `rotate(${ticker.angle || 0}deg)`,
        width: vertical ? `${ticker.font_size * 1.6}px` : undefined,
        height: vertical ? undefined : `${ticker.font_size * 1.5 + 20}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <div
        className={'tk-track ' + (vertical ? 'v' : 'h') + (isRev ? ' rev' : '')}
        style={{ animationDuration: `${duration}s` }}
      >
        {chunk}{chunk}
      </div>
    </div>
  );
}
