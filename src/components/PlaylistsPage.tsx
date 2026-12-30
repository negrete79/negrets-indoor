import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getUser, Pencil, Trash, CopyIc, UploadField, Field } from './ui';
import { Scene, Playlist, Ticker, SceneType, PlaylistSide } from '../lib/types';
import SceneModal from './SceneModal';
import TickerModal from './TickerModal';

const TYPE_LABEL: Record<string, string> = {
  youtube: 'YouTube', video: 'Vídeo MP4', image: 'Imagem', text: 'Texto',
  weather: 'Clima', rss: 'Notícias RSS', site: 'Site / Link', banner: 'Banner', zones: 'Zonas'
};

function SideEditor({ title, side, setSide }: { title: string; side: PlaylistSide; setSide: (s: PlaylistSide) => void }) {
  const type = side.type || 'none';
  return (
    <div className="card" style={{ flex: '1 1 300px' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="card-title" style={{ margin: 0 }}>{title}</div>
        <button type="button" className={'toggle' + (side.enabled ? ' on' : '')} onClick={() => setSide({ ...side, enabled: !side.enabled, type: !side.enabled && type === 'none' ? 'clock' : type })} />
      </div>
      <Field label="Conteúdo">
        <select className="select" value={type} disabled={!side.enabled}
          onChange={(e) => setSide({ ...side, type: e.target.value as PlaylistSide['type'] })}>
          <option value="none">Desligada</option>
          <option value="clock">Relógio</option>
          <option value="weather">Clima resumido</option>
          <option value="logo">Logo</option>
          <option value="text">Texto / aviso</option>
        </select>
      </Field>
      {side.enabled && type === 'text' && (
        <Field label="Texto da zona">
          <input className="input" value={side.text || ''} onChange={(e) => setSide({ ...side, text: e.target.value })} placeholder="Ex.: Não perca nossas promoções" />
        </Field>
      )}
      {side.enabled && type === 'logo' && (
        <Field label="Logo da zona">
          <UploadField accept="image/png,image/jpeg,image/webp,image/svg+xml" label="PNG, JPG, WEBP ou SVG" value={side.logo_url || ''}
            onUploaded={(url) => setSide({ ...side, logo_url: url })} />
        </Field>
      )}
      {side.enabled && type === 'weather' && <div className="hint">Mostra temperatura, mínima/máxima e cidade. Usa o local das cenas de clima da playlist.</div>}
    </div>
  );
}

export default function PlaylistsPage() {
  const [pls, setPls] = useState<Playlist[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [tickers, setTickers] = useState<Ticker[]>([]);
  const [loading, setLoading] = useState(true);
  const [sceneEdit, setSceneEdit] = useState<{ editing: Partial<Scene> | null; type?: SceneType } | null>(null);
  const [tickerEdit, setTickerEdit] = useState<Partial<Ticker> | null>(null);
  const [newPlName, setNewPlName] = useState('');
  const [creatingPl, setCreatingPl] = useState(false);
  const [sideL, setSideL] = useState<PlaylistSide>({ enabled: false, type: 'none' });
  const [sideR, setSideR] = useState<PlaylistSide>({ enabled: false, type: 'none' });

  // carrega as zonas laterais da playlist selecionada
  useEffect(() => {
    const p = pls.find((x) => x.id === sel);
    setSideL(p?.side_left || { enabled: false, type: 'none' });
    setSideR(p?.side_right || { enabled: false, type: 'none' });
  }, [sel, pls]);

  const [sideSaved, setSideSaved] = useState('');
  async function saveSides() {
    if (!sel) return;
    const { error } = await supabase.from('playlists').update({ side_left: sideL, side_right: sideR }).eq('id', sel);
    if (error) {
      setSideSaved('ERRO: ' + error.message);
      setTimeout(() => setSideSaved(''), 6000);
    } else {
      setSideSaved('Salvo');
      setTimeout(() => setSideSaved(''), 3000);
    }
  }

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('playlists').select('*').order('created_at', { ascending: true });
      const list = (data || []) as Playlist[];
      setPls(list);
      if (list[0] && !sel) setSel(list[0].id);
      setLoading(false);
    })();
    const ch = supabase.channel('panel-pls')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'playlists' }, refresh)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  useEffect(() => { if (sel) refreshScenes(); }, [sel]);

  async function refreshScenes() {
    if (!sel) return;
    const [s, t] = await Promise.all([
      supabase.from('scenes').select('*').eq('playlist_id', sel).order('position', { ascending: true }),
      supabase.from('tickers').select('*').eq('playlist_id', sel).order('created_at', { ascending: true })
    ]);
    setScenes((s.data || []) as Scene[]);
    setTickers((t.data || []) as Ticker[]);
  }

  async function refresh() {
    const { data } = await supabase.from('playlists').select('*').order('created_at', { ascending: true });
    setPls((data || []) as Playlist[]);
  }

  async function createPl() {
    const name = newPlName.trim();
    if (!name) return;
    const user = await getUser();
    const { data } = await supabase.from('playlists').insert({ name, user_id: user, orientation: 'landscape', active: true }).select().single();
    setNewPlName('');
    setCreatingPl(false);
    if (data) { setPls((p) => [...p, data as Playlist]); setSel(data.id); }
  }

  async function renamePl(p: Playlist) {
    const name = prompt('Novo nome da playlist:', p.name);
    if (name?.trim()) { await supabase.from('playlists').update({ name: name.trim() }).eq('id', p.id); refresh(); }
  }

  async function togglePl(p: Playlist, active: boolean) {
    await supabase.from('playlists').update({ active }).eq('id', p.id);
    refresh();
  }

  async function deletePl(p: Playlist) {
    if (!confirm(`Excluir a playlist "${p.name}" e todas as cenas dela?`)) return;
    await supabase.from('playlists').delete().eq('id', p.id);
    const { data } = await supabase.from('playlists').select('*').order('created_at', { ascending: true });
    const list = (data || []) as Playlist[];
    setPls(list);
    setSel(list[0]?.id ?? null);
  }

  async function saveScene(row: Partial<Scene>) {
    const user = await getUser();
    const payload = { ...row, user_id: user, playlist_id: sel, config: row.config || {} };
    if (row.id) await supabase.from('scenes').update(payload).eq('id', row.id);
    else await supabase.from('scenes').insert({ ...payload, position: scenes.length, duration_sec: row.duration_sec ?? 15 });
    setSceneEdit(null);
    refreshScenes();
  }

  async function patchScene(id: string, patch: Partial<Scene>) {
    await supabase.from('scenes').update(patch).eq('id', id);
    refreshScenes();
  }

  async function moveScene(s: Scene, dir: -1 | 1) {
    const idx = scenes.findIndex((x) => x.id === s.id);
    const j = idx + dir;
    if (j < 0 || j >= scenes.length) return;
    const other = scenes[j];
    await supabase.from('scenes').update({ position: j }).eq('id', s.id);
    await supabase.from('scenes').update({ position: idx }).eq('id', other.id);
    refreshScenes();
  }

  async function dupScene(s: Scene) {
    const user = await getUser();
    const { id, created_at, ...rest } = s;
    await supabase.from('scenes').insert({ ...rest, name: s.name + ' (cópia)', position: scenes.length, user_id: user });
    refreshScenes();
  }

  async function delScene(s: Scene) {
    if (!confirm(`Excluir a cena "${s.name}"?`)) return;
    await supabase.from('scenes').delete().eq('id', s.id);
    refreshScenes();
  }

  async function saveTicker(row: Partial<Ticker>) {
    const user = await getUser();
    const payload = { ...row, user_id: user, playlist_id: sel };
    if (row.id) await supabase.from('tickers').update(payload).eq('id', row.id);
    else await supabase.from('tickers').insert(payload);
    setTickerEdit(null);
    refreshScenes();
  }

  async function delTicker(t: Ticker) {
    if (!confirm(`Excluir o letreiro?`)) return;
    await supabase.from('tickers').delete().eq('id', t.id);
    refreshScenes();
  }

  const selPl = pls.find((p) => p.id === sel);

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Playlists e cenas</h2>
          <p>Monte a programação: ordem, tempo de cada cena, letreiros e conteúdo.</p>
        </div>
        {!creatingPl ? (
          <button className="btn" onClick={() => setCreatingPl(true)}>Nova playlist</button>
        ) : (
          <div className="row">
            <input className="input" style={{ width: 220 }} placeholder="Nome da playlist" value={newPlName} onChange={(e) => setNewPlName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && createPl()} autoFocus />
            <button className="btn" onClick={createPl}>Criar</button>
            <button className="btn ghost" onClick={() => setCreatingPl(false)}>Cancelar</button>
          </div>
        )}
      </div>

      {loading ? <div className="empty"><div className="spin" style={{ margin: '0 auto' }} /></div> : pls.length === 0 ? (
        <div className="empty"><b>Nenhuma playlist</b>Crie a primeira playlist para começar a montar a programação.</div>
      ) : (
        <>
          <div className="row" style={{ marginBottom: 18, overflowX: 'auto', paddingBottom: 4 }}>
            {pls.map((p) => (
              <div key={p.id} className="row" style={{
                padding: '8px 6px 8px 14px', borderRadius: 12, border: p.id === sel ? '1.5px solid var(--green)' : '1px solid var(--line)',
                background: p.id === sel ? 'var(--green-soft)' : '#fff', cursor: 'pointer'
              }} onClick={() => setSel(p.id)}>
                <b style={{ fontSize: 14, whiteSpace: 'nowrap' }}>{p.name}</b>
                <span className="dot" style={{ marginTop: 0 }} />
                <button className="icon-btn" title="Renomear" onClick={(e) => { e.stopPropagation(); renamePl(p); }}><Pencil /></button>
                <button className="icon-btn" title="Excluir" onClick={(e) => { e.stopPropagation(); deletePl(p); }}><Trash /></button>
              </div>
            ))}
          </div>

          {selPl && (
            <>
              <div className="row" style={{ marginBottom: 14 }}>
                <span className="chip">{scenes.filter((s) => s.active).length} cenas ativas de {scenes.length}</span>
                <span className="chip gray">{selPl.orientation === 'portrait' ? 'Totem 9:16' : 'Deitado 16:9'}</span>
                <span className="grow" />
                <span className="muted">Playlist ativa</span>
                <ToggleMini on={selPl.active} onChange={(v) => togglePl(selPl, v)} />
              </div>

              {scenes.length === 0 && <div className="empty"><b>Playlist vazia</b>Adicione YouTube, MP4, imagens, clima, RSS, banners, texto ou zonas.</div>}

              {scenes.map((s, i) => (
                <div className="list-row" key={s.id}>
                  <span className="num">{i + 1}</span>
                  <div style={{ minWidth: 130, flex: '1 1 160px' }}>
                    <b>{s.name || TYPE_LABEL[s.type]}</b>
                    <div className="muted">{TYPE_LABEL[s.type] || s.type}</div>
                    {s.type === 'rss' && s.config?.rss_url && (
                      <div className="hint" style={{ wordBreak: 'break-all' }} title="RSS salvo nesta cena">RSS: {s.config.rss_url}</div>
                    )}
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <input className="input" style={{ width: 74, padding: '6px 8px' }} type="number" min={0} max={3600}
                      value={s.duration_sec} title="Tempo em segundos (0 = até o fim, para vídeos)"
                      onChange={(e) => patchScene(s.id, { duration_sec: Math.max(0, Number(e.target.value) || 0) })} />
                    <span className="muted">seg</span>
                  </div>
                  <ToggleMini on={s.active} onChange={(v) => patchScene(s.id, { active: v })} />
                  <button className="icon-btn" title="Subir" onClick={() => moveScene(s, -1)} disabled={i === 0}>↑</button>
                  <button className="icon-btn" title="Descer" onClick={() => moveScene(s, 1)} disabled={i === scenes.length - 1}>↓</button>
                  <button className="icon-btn" title="Editar" onClick={() => setSceneEdit({ editing: s })}><Pencil /></button>
                  <button className="icon-btn" title="Duplicar" onClick={() => dupScene(s)}><CopyIc /></button>
                  <button className="icon-btn" title="Excluir" onClick={() => delScene(s)}><Trash /></button>
                </div>
              ))}

              <button className="btn" style={{ marginTop: 8 }} onClick={() => setSceneEdit({ editing: null })}>Adicionar cena</button>

              <div className="card" style={{ marginTop: 26 }}>
                <div className="card-title">Zonas laterais (aparecem sobre todas as cenas)</div>
                <div className="hint" style={{ marginBottom: 12 }}>Na horizontal: esquerda e direita com 20% cada, o conteúdo central ocupa 60%. Na vertical: viram faixa no topo e no rodapé. Desligada, o centro ocupa o espaço.</div>
                <div className="row" style={{ alignItems: 'stretch' }}>
                  <SideEditor title="Zona esquerda / topo" side={sideL} setSide={setSideL} />
                  <SideEditor title="Zona direita / rodapé" side={sideR} setSide={setSideR} />
                </div>
                <div className="row" style={{ marginTop: 12 }}>
                  <button className="btn" onClick={saveSides}>Salvar zonas laterais</button>
                  {sideSaved && (
                    <span className={sideSaved === 'Salvo' ? 'ok-msg' : 'err-msg'} style={{ padding: '8px 14px' }}>
                      {sideSaved === 'Salvo' ? 'Salvo — a TV atualiza em segundos' : sideSaved}
                    </span>
                  )}
                </div>
              </div>

              <div className="card" style={{ marginTop: 26 }}>
                <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                  <div className="card-title" style={{ margin: 0 }}>Letreiros desta playlist</div>
                  <button className="btn small" onClick={() => setTickerEdit({ text: '', source: 'manual', direction: 'left', pos: 'bottom', angle: 0, speed: 80, font_family: 'Inter', font_size: 42, color: '#FFFFFF', bg_color: '#111827', bg_opacity: 70, separator: '  •  ', overlay: false, active: true, template: 'classico', effect: 'none' })}>Novo letreiro</button>
                </div>
                {tickers.length === 0 && <div className="empty" style={{ padding: 16 }}>Nenhum letreiro. Adicione um letreiro fixo por cima de todas as cenas.</div>}
                {tickers.map((t) => (
                  <div className="list-row" key={t.id}>
                    <b style={{ minWidth: 100, flex: '1 1 140px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {t.source === 'manual' ? t.text : t.source === 'rss' ? 'Manchetes RSS' : 'Clima'}
                    </b>
                    {t.source === 'rss' && (
                      <span className="hint" style={{ flex: '1 1 200px', wordBreak: 'break-all' }} title="RSS salvo no letreiro">RSS: {t.text || '(vazio)'}</span>
                    )}
                    <span className="chip gray">{t.pos}{t.overlay ? ' + fixo' : ''}</span>
                    <span className="chip gray">{t.direction}</span>
                    <ToggleMini on={t.active} onChange={(v) => supabase.from('tickers').update({ active: v }).eq('id', t.id).then(refreshScenes)} />
                    <button className="icon-btn" onClick={() => setTickerEdit(t)}><Pencil /></button>
                    <button className="icon-btn" onClick={() => delTicker(t)}><Trash /></button>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {sceneEdit && (
        <SceneModal
          playlistId={sel!}
          initial={sceneEdit.editing}
          scenes={scenes}
          onClose={() => setSceneEdit(null)}
          onSave={saveScene}
        />
      )}
      {tickerEdit && (
        <TickerModal
          initial={tickerEdit}
          onClose={() => setTickerEdit(null)}
          onSave={saveTicker}
        />
      )}
    </>
  );
}

function ToggleMini({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" className={'toggle' + (on ? ' on' : '')} onClick={() => onChange(!on)} />;
}
