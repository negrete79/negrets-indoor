import { useEffect, useState } from 'react';
import { Ticker, WeatherData, RssItem } from '../../lib/types';
import { supabase } from '../../lib/supabase';
import { fetchWeather, weatherTickerText } from '../../lib/weather';
import { fetchRss } from '../../lib/rss';
import TickerBar from './TickerBar';

export default function TickerView({ ticker, playlistId }: { ticker: Ticker; playlistId: string }) {
  const [text, setText] = useState(ticker.text || '');

  // conteudo conforme a fonte
  useEffect(() => {
    let alive = true;
    if (ticker.source === 'manual') {
      setText(ticker.text || '');
      return;
    }
    async function load() {
      try {
        if (ticker.source === 'weather') {
          // usa a mesma cidade das cenas de clima da playlist, se existirem
          const { data: ws } = await supabase.from('scenes').select('config').eq('playlist_id', playlistId).eq('type', 'weather').limit(1);
          const wc: any = ws?.[0]?.config || {};
          const w: WeatherData = await fetchWeather(wc.weather_mode || 'ip', wc.weather_city || '');
          if (alive) setText(weatherTickerText(w));
        } else if (ticker.source === 'rss') {
          const feedUrl = (ticker.text || '').trim();
          if (!feedUrl) { if (alive) setText('Configure o link RSS do letreiro no painel'); return; }
          const items: RssItem[] = await fetchRss(feedUrl);
          if (alive && items.length) {
            setText(items.slice(0, 12).map((i) => i.title).join(ticker.separator || '  •  '));
          }
        }
      } catch (e: any) {
        console.error('[TV]', ticker.source === 'rss' ? 'rss falhou:' : 'clima falhou:', e?.message || e);
        if (alive && ticker.source === 'rss') setText('Aguardando notícias...');
        if (alive && ticker.source === 'weather') setText('Aguardando clima...');
      }
    }
    load();
    const iv = setInterval(load, 15 * 60 * 1000);
    return () => { alive = false; clearInterval(iv); };
  }, [ticker.id, ticker.source, ticker.text, ticker.separator, playlistId]);

  return <TickerBar ticker={ticker} text={text} />;
}
