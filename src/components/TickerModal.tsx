import { useState } from 'react';
import { Ticker, FONTS } from '../lib/types';
import { fetchWeather, weatherTickerText } from '../lib/weather';
import { fetchRss } from '../lib/rss';
import { Modal, Field, Toggle, RangeRow } from './ui';

export default function TickerModal({ initial, onClose, onSave }: {
  initial: Partial<Ticker>; onClose: () => void; onSave: (t: Partial<Ticker>) => void;
}) {
  const [t, setT] = useState<Partial<Ticker>>(initial);
  const [test, setTest] = useState('');
  const set = (p: Partial<Ticker>) => setT({ ...t, ...p });

  async function runTest() {
    setTest('');
    try {
      if (t.source === 'rss') {
        // usa o feed da primeira cena RSS da playlist como amostra
        const items = await fetchRss(t.text || '');
        setTest(`RSS configurado manualmente. A TV usará o feed das cenas RSS: ${items.length ? items[0].title.slice(0, 60) : ''}`);
      } else if (t.source === 'weather') {
        const w = await fetchWeather('ip', '');
        setTest(weatherTickerText(w).slice(0, 120));
      } else setTest('Letreiro manual: será exibido o texto digitado.');
    } catch (e: any) { setTest('Aviso: ' + (e.message || 'erro') + ' - o letreiro segue funcionando com o que houver.'); }
  }

  const bg = t.bg_color || '#111827';

  return (
    <Modal title={t.id ? 'Editar letreiro' : 'Novo letreiro'} onClose={onClose} wide>
      <div className="editor-split">
        <div>
          <Field label="Conteúdo">
            <div className="seg">
              <button className={(t.source || 'manual') === 'manual' ? 'on' : ''} onClick={() => set({ source: 'manual' })}>Texto digitado</button>
              <button className={t.source === 'rss' ? 'on' : ''} onClick={() => set({ source: 'rss' })}>Do RSS</button>
              <button className={t.source === 'weather' ? 'on' : ''} onClick={() => set({ source: 'weather' })}>Do clima</button>
            </div>
          </Field>
          {(t.source || 'manual') === 'manual' && (
            <Field label="Texto">
              <input className="input" value={t.text || ''} onChange={(e) => set({ text: e.target.value })} placeholder="Bem-vindo! Confira as ofertas de hoje." />
            </Field>
          )}
          {t.source === 'rss' && (
            <Field label="Feed do letreiro" hint="Cole aqui o link RSS só para o letreiro (independente das cenas)">
              <input className="input" value={t.text || ''} onChange={(e) => set({ text: e.target.value })} placeholder="https://g1.globo.com/rss/g1/" />
            </Field>
          )}
          {t.source === 'weather' && (
            <div className="hint" style={{ marginBottom: 10 }}>O letreiro usa automaticamente o resumo do clima (temperatura, sensação, umidade, vento e condição).</div>
          )}
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="field" style={{ margin: 0 }}>
              <label>Direção</label>
              <div className="seg">
                <button className={(t.direction || 'left') === 'left' ? 'on' : ''} onClick={() => set({ direction: 'left' })}>Esq</button>
                <button className={t.direction === 'right' ? 'on' : ''} onClick={() => set({ direction: 'right' })}>Dir</button>
                <button className={t.direction === 'up' ? 'on' : ''} onClick={() => set({ direction: 'up' })}>Cima</button>
                <button className={t.direction === 'down' ? 'on' : ''} onClick={() => set({ direction: 'down' })}>Baixo</button>
              </div>
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Posição</label>
              <div className="seg">
                <button className={(t.pos || 'bottom') === 'top' ? 'on' : ''} onClick={() => set({ pos: 'top' })}>Topo</button>
                <button className={(t.pos || 'bottom') === 'bottom' ? 'on' : ''} onClick={() => set({ pos: 'bottom' })}>Base</button>
                <button className={t.pos === 'left' ? 'on' : ''} onClick={() => set({ pos: 'left' })}>Lateral</button>
                <button className={t.pos === 'right' ? 'on' : ''} onClick={() => set({ pos: 'right' })}>Lateral</button>
              </div>
            </div>
          </div>
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="field" style={{ margin: 0 }}>
              <label>Fonte</label>
              <select className="select" style={{ width: 140 }} value={t.font_family || 'Inter'} onChange={(e) => set({ font_family: e.target.value })}>
                {FONTS.map((f) => <option key={f}>{f}</option>)}
              </select>
            </div>
            <div className="field" style={{ width: 90, margin: 0 }}>
              <label>Tamanho</label>
              <input className="input" type="number" min={14} max={200} value={t.font_size ?? 42} onChange={(e) => set({ font_size: Number(e.target.value) || 42 })} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Cor da letra</label>
              <input className="color-in" type="color" value={t.color || '#FFFFFF'} onChange={(e) => set({ color: e.target.value })} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Cor do fundo</label>
              <input className="color-in" type="color" value={bg} onChange={(e) => set({ bg_color: e.target.value })} />
            </div>
            <div className="field" style={{ width: 120, margin: 0 }}>
              <label>Separador</label>
              <input className="input" value={t.separator || '  •  '} onChange={(e) => set({ separator: e.target.value })} />
            </div>
          </div>
          <RangeRow label="Ângulo" value={t.angle ?? 0} min={-45} max={45} unit="°" onChange={(v) => set({ angle: v })} />
          <RangeRow label="Velocidade" value={t.speed ?? 80} min={20} max={400} unit="px/s" onChange={(v) => set({ speed: v })} />
          <RangeRow label="Fundo (opacidade)" value={t.bg_opacity ?? 70} min={0} max={100} unit="%" onChange={(v) => set({ bg_opacity: v })} />
          <div className="row" style={{ margin: '10px 0 14px' }}>
            <span className="muted">Fixo por cima de todas as cenas</span>
            <Toggle on={!!t.overlay} onChange={(v) => set({ overlay: v })} />
            <span className="grow" />
            <span className="muted">Ativo</span>
            <Toggle on={t.active ?? true} onChange={(v) => set({ active: v })} />
          </div>
          <button className="btn ghost" onClick={runTest}>Testar conteúdo</button>
          {test && <div className="ok-msg" style={{ marginTop: 10 }}>{test}</div>}
        </div>

        <div>
          <div className="card-title">Prévia</div>
          <div style={{ position: 'relative', height: 160, background: '#000', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{
              position: 'absolute', left: 0, right: 0, top: (t.pos || 'bottom') === 'top' ? 0 : undefined,
              bottom: (t.pos || 'bottom') === 'bottom' ? 0 : undefined,
              height: Math.max(28, Math.round((t.font_size ?? 42) * 0.5 + 24)),
              background: `rgba(${parseInt(bg.slice(1, 3), 16)},${parseInt(bg.slice(3, 5), 16)},${parseInt(bg.slice(5, 7), 16)},${(t.bg_opacity ?? 70) / 100})`,
              transform: `rotate(${t.angle ?? 0}deg)`,
              display: 'flex', alignItems: 'center', overflow: 'hidden'
            }}>
              <div style={{
                fontFamily: `'${t.font_family || 'Inter'}', sans-serif`, fontSize: Math.min(22, (t.font_size ?? 42) / 2),
                color: t.color || '#fff', whiteSpace: 'nowrap', fontWeight: 700
              }}>
                {((t.source === 'manual' ? t.text : t.source === 'rss' ? 'Manchete 1  •  Manchete 2  •  Manchete 3' : 'São Paulo: 27°C  •  Sensação 29°C  •  Umidade 60%') + (t.separator || '  •  ')).repeat(3)}
              </div>
            </div>
          </div>
          <div className="hint" style={{ marginTop: 8 }}>A velocidade real e o rolar contínuo são aplicados na TV.</div>
        </div>
      </div>

      <div className="row" style={{ marginTop: 18 }}>
        <span className="grow" />
        <button className="btn" onClick={() => onSave(t)}>Salvar letreiro</button>
      </div>
    </Modal>
  );
}
