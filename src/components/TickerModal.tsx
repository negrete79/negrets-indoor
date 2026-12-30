import { useState } from 'react';
import { Ticker, FONTS } from '../lib/types';
import { fetchWeather, weatherTickerText } from '../lib/weather';
import { testRss } from '../lib/rss';
import { Modal, Field, Toggle, RangeRow } from './ui';
import TickerBar, { TICKER_TEMPLATES, templateDefaults } from './tv/TickerBar';

export default function TickerModal({ initial, onClose, onSave }: {
  initial: Partial<Ticker>; onClose: () => void; onSave: (t: Partial<Ticker>) => void;
}) {
  const [t, setT] = useState<Partial<Ticker>>(initial);
  const [test, setTest] = useState('');
  const [testErr, setTestErr] = useState('');
  const set = (p: Partial<Ticker>) => setT({ ...t, ...p });

  async function runTest() {
    setTest(''); setTestErr('');
    try {
      if (t.source === 'rss') {
        const res = await testRss(t.text || '');
        const lines = res.map((r) => `${r.url}: ${r.ok ? r.count + ' manchetes' : r.error}`).join('\n');
        setTest('Resultado por feed:\n' + lines);
      } else if (t.source === 'weather') {
        const w = await fetchWeather('ip', '');
        setTest(weatherTickerText(w).slice(0, 140));
      } else setTest('Letreiro manual: será exibido o texto digitado.');
    } catch (e: any) { setTestErr(e.message || 'erro ao testar'); }
  }

  function pickTemplate(v: string) {
    set({ template: v, ...templateDefaults(v) });
  }

  const fakeTicker = { ...t, id: 'preview', playlist_id: null, template: t.template || 'classico' } as Ticker;
  const sample = t.source === 'manual'
    ? (t.text || 'Bem-vindo! Confira as ofertas de hoje.')
    : t.source === 'rss'
      ? 'Manchete 1  •  Manchete 2  •  Manchete 3  •  Manchete 4  •  Manchete 5'
      : 'São Paulo: 27°C  •  Sensação 29°C  •  Umidade 60%  •  Vento 12 km/h';

  const tpl = t.template || 'classico';

  return (
    <Modal title={t.id ? 'Editar letreiro' : 'Novo letreiro'} onClose={onClose} wide footer={
      <>
        <button className="btn ghost" onClick={onClose}>Cancelar</button>
        <span className="grow" />
        <button className="btn" onClick={() => onSave(t)}>Salvar letreiro</button>
      </>
    }>
      <div className="editor-split">
        <div>
          <Field label="Modelo" hint="Depois de escolher, você pode ajustar cores, posição, velocidade e fonte à vontade.">
            <div className="tpl-grid">
              {TICKER_TEMPLATES.map((tp) => (
                <button key={tp.v} className={'tpl-opt' + (tpl === tp.v ? ' on' : '')} onClick={() => pickTemplate(tp.v)}>
                  <b>{tp.label}</b>
                  <span className="hint">{tp.desc}</span>
                </button>
              ))}
            </div>
          </Field>
          <Field label="Efeito das letras" hint="Animação aplicada ao texto do letreiro. Colorido troca as cores em arco-íris; Brilho pulsa; Piscante alterna.">
            <div className="seg">
              <button className={(t.effect || 'none') === 'none' ? 'on' : ''} onClick={() => set({ effect: 'none' })}>Nenhum</button>
              <button className={t.effect === 'glow' ? 'on' : ''} onClick={() => set({ effect: 'glow' })}>Brilho</button>
              <button className={t.effect === 'color' ? 'on' : ''} onClick={() => set({ effect: 'color' })}>Colorido</button>
              <button className={t.effect === 'blink' ? 'on' : ''} onClick={() => set({ effect: 'blink' })}>Piscante</button>
            </div>
          </Field>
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
            <Field label="Feed do letreiro" hint="Cole aqui o link RSS só para o letreiro (aceita vários separados por ;) — independente das cenas">
              <input className="input" value={t.text || ''} onChange={(e) => set({ text: e.target.value })} placeholder="https://playmakerbrasil.com.br/feed/" />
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
                <button className={(t.pos || 'bottom') === 'bottom' ? 'on' : ''} onClick={() => set({ pos: 'bottom' })}>Rodapé</button>
                <button className={t.pos === 'left' ? 'on' : ''} onClick={() => set({ pos: 'left' })}>Lateral esq</button>
                <button className={t.pos === 'right' ? 'on' : ''} onClick={() => set({ pos: 'right' })}>Lateral dir</button>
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
              <input className="color-in" type="color" value={t.bg_color || '#111827'} onChange={(e) => set({ bg_color: e.target.value })} />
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
          {test && <div className="ok-msg" style={{ marginTop: 10, whiteSpace: 'pre-wrap' }}>{test}</div>}
          {testErr && <div className="err-msg" style={{ marginTop: 10 }}>{testErr}</div>}
        </div>

        <div>
          <div className="card-title">Prévia ao vivo</div>
          <div style={{ position: 'relative', height: 170, background: 'linear-gradient(160deg,#0F172A,#064E3B)', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,.25)', fontSize: 12, fontWeight: 700, letterSpacing: 2 }}>CENA DA TV</div>
            <TickerBar ticker={fakeTicker} text={sample} preview />
          </div>
          <div className="hint" style={{ marginTop: 8 }}>Esta prévia usa o mesmo componente exibido na TV: posição, ângulo, modelo e cores aparecem como vão rodar.</div>
        </div>
      </div>
    </Modal>
  );
}
