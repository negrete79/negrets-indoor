import { useEffect, useState } from 'react';
import { supabase, genCode } from '../lib/supabase';
import { getUser, Pencil, Trash } from './ui';
import { Modal, Field, Toggle } from './ui';
import { Tv, Playlist, Orientation } from '../lib/types';
import { isOnline, timeAgo, copyText, tvLink, getTvBase, resolveTvBaseFromServer } from '../lib/utils';

export default function TvsPage() {
  const [tvs, setTvs] = useState<Tv[]>([]);
  const [pls, setPls] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newOri, setNewOri] = useState<Orientation>('landscape');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [tick, setTick] = useState(0);
  const [tvBase, setTvBaseState] = useState(getTvBase());

  useEffect(() => {
    load();
    // descobre o dominio de producao real (o painel pode estar num preview da Vercel)
    resolveTvBaseFromServer().then((base) => setTvBaseState(base));
    const ch = supabase.channel('panel-tvs')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tvs' }, () => load())
      .subscribe();
    const iv = setInterval(() => setTick((t) => t + 1), 30000);
    return () => { supabase.removeChannel(ch); clearInterval(iv); };
  }, []);

  async function load() {
    const [t, p] = await Promise.all([
      supabase.from('tvs').select('*').order('created_at', { ascending: true }),
      supabase.from('playlists').select('id, name').order('name')
    ]);
    setTvs((t.data || []) as Tv[]);
    setPls((p.data || []) as Playlist[]);
    setLoading(false);
  }

  async function create() {
    if (!newName.trim()) return;
    setBusy(true);
    const user = await getUser();
    let ok = false;
    for (let i = 0; i < 6 && !ok; i++) {
      const code = genCode();
      const { error } = await supabase.from('tvs').insert({
        user_id: user, name: newName.trim(), code, orientation: newOri, last_seen: null
      });
      ok = !error;
    }
    setBusy(false);
    setCreating(false);
    setNewName('');
    if (!ok) alert('Não foi possível criar a TV. Verifique a configuração do Supabase.');
  }

  async function rename(tv: Tv) {
    const name = prompt('Novo nome da TV:', tv.name);
    if (name && name.trim()) await supabase.from('tvs').update({ name: name.trim() }).eq('id', tv.id);
  }

  async function setPlaylist(tv: Tv, playlist_id: string | null) {
    await supabase.from('tvs').update({ playlist_id }).eq('id', tv.id);
  }

  const [rotateMsg, setRotateMsg] = useState<Record<string, string>>({});

  // Orientacao e rotacao sao gravadas JUNTAS, numa unica gravacao no banco:
  // Deitado = horizontal + 0 graus; Totem = vertical + 90 graus. Nunca 180.
  async function setLayout(tv: Tv, mode: Orientation) {
    const patch: Partial<Tv> = mode === 'portrait'
      ? { orientation: 'portrait', rotation: 90 }
      : { orientation: 'landscape', rotation: 0 };
    const { error } = await supabase.from('tvs').update(patch).eq('id', tv.id);
    const msg = error
      ? 'ERRO: ' + error.message
      : mode === 'portrait' ? 'Salvo: Totem (vertical). A TV gira em até 5 segundos.' : 'Salvo: Deitado (horizontal). A TV gira em até 5 segundos.';
    setRotateMsg((m) => ({ ...m, [tv.id]: msg }));
    setTimeout(() => setRotateMsg((m) => ({ ...m, [tv.id]: '' })), 6000);
    load();
  }

  async function remove(tv: Tv) {
    if (!confirm(`Remover a TV "${tv.name}"?`)) return;
    await supabase.from('tvs').delete().eq('id', tv.id);
  }

  async function copyLink(tv: Tv) {
    const link = tvLink(tv.code);
    await copyText(link);
    setCopied(tv.id);
    setTimeout(() => setCopied(''), 2000);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>TVs / Players</h2>
          <p>Cadastre cada TV, copie o link e abra no navegador da televisão ou totem.</p>
        </div>
        <button className="btn" onClick={() => setCreating(true)}>Nova TV</button>
      </div>

      {loading ? <div className="empty"><div className="spin" style={{ margin: '0 auto' }} /></div> : tvs.length === 0 ? (
        <div className="empty"><b>Nenhuma TV cadastrada</b>Clique em "Nova TV" para gerar o código de conexão.</div>
      ) : (
        <div className="grid-cards">
          {tvs.map((tv) => (
            <div className="card tv-card" key={tv.id} data-tick={tick} data-base={tvBase}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b style={{ fontSize: 16 }}>{tv.name}</b>
                <span className="chip" style={isOnline(tv.last_seen) ? {} : { background: '#F3F4F6', color: 'var(--gray)' }}>
                  <span className={'dot ' + (isOnline(tv.last_seen) ? 'on' : 'off')} />
                  {isOnline(tv.last_seen) ? 'Online' : 'Offline'}
                </span>
              </div>
              <div className="tv-code">{tv.code}</div>
              <div className="tv-link">{tvLink(tv.code)}</div>
              <div className="muted">Visto {timeAgo(tv.last_seen)}</div>
              <div className="field" style={{ margin: 0 }}>
                <label>Playlist</label>
                <select className="select" value={tv.playlist_id || ''} onChange={(e) => setPlaylist(tv, e.target.value || null)}>
                  <option value="">Nenhuma</option>
                  {pls.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="row">
                <button
                  className="btn ghost small"
                  title="Alterna entre Deitado (horizontal) e Totem (vertical). A TV obedece em até 5 segundos, sem recarregar."
                  onClick={() => setLayout(tv, tv.orientation === 'portrait' ? 'landscape' : 'portrait')}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 6 }}><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>
                  {tv.orientation === 'portrait' ? 'Girar para Deitado' : 'Girar para Totem'}
                </button>
                <div className="seg">
                  <button className={tv.orientation !== 'portrait' ? 'on' : ''} onClick={() => setLayout(tv, 'landscape')}>Deitado 16:9</button>
                  <button className={tv.orientation === 'portrait' ? 'on' : ''} onClick={() => setLayout(tv, 'portrait')}>Totem 9:16</button>
                </div>
              </div>
              {rotateMsg[tv.id] && (
                <div className={rotateMsg[tv.id].startsWith('ERRO') ? 'err-msg' : 'ok-msg'}>{rotateMsg[tv.id]}</div>
              )}
              <div className="row" style={{ marginTop: 'auto' }}>
                <a className="btn small" href={tvLink(tv.code)} target="_blank" rel="noreferrer">Abrir TV</a>
                <button className="btn ghost small" onClick={() => copyLink(tv)}>{copied === tv.id ? 'Copiado!' : 'Copiar link'}</button>
                <span className="grow" />
                <button className="icon-btn" title="Renomear" onClick={() => rename(tv)}><Pencil /></button>
                <button className="icon-btn" title="Remover" onClick={() => remove(tv)}><Trash /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {creating && (
        <Modal title="Nova TV" onClose={() => setCreating(false)} footer={
          <>
            <button className="btn ghost" onClick={() => setCreating(false)}>Cancelar</button>
            <span className="grow" />
            <button className="btn" disabled={busy || !newName.trim()} onClick={create}>{busy ? 'Criando...' : 'Criar TV'}</button>
          </>
        }>
          <Field label="Nome da TV" hint="Ex.: TV Recepção, Totem Caixa 2">
            <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="TV Recepção" autoFocus />
          </Field>
          <Field label="Orientação">
            <div className="seg">
              <button className={newOri === 'landscape' ? 'on' : ''} onClick={() => setNewOri('landscape')}>Deitado 16:9</button>
              <button className={newOri === 'portrait' ? 'on' : ''} onClick={() => setNewOri('portrait')}>Totem 9:16</button>
            </div>
          </Field>
        </Modal>
      )}
    </>
  );
}
