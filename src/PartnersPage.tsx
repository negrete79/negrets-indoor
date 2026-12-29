import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Modal, Field, Toggle, UploadField, getUser, Pencil, Trash, CopyIc } from './ui';
import { Partner, Priority } from '../lib/types';

const PRIO_LABEL: Record<Priority, string> = { padrao: 'Padrão', destaque: 'Destaque', premium: 'Premium' };
const PRIO_CLASS: Record<Priority, string> = { padrao: 'chip gray', destaque: 'chip amber', premium: 'chip' };

const empty: Partial<Partner> = { name: '', whatsapp: '', message: '', logo_url: '', display_sec: 8, priority: 'padrao', active: true };

export default function PartnersPage() {
  const [list, setList] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Partner> | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    load();
    const ch = supabase.channel('panel-partners')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'partners' }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  async function load() {
    const { data } = await supabase.from('partners').select('*').order('created_at', { ascending: true });
    setList((data || []) as Partner[]);
    setLoading(false);
  }

  async function save() {
    if (!editing?.name?.trim()) return;
    setBusy(true);
    const user = await getUser();
    const row = { ...editing, user_id: user, display_sec: editing.display_sec || 8 };
    if (editing.id) await supabase.from('partners').update(row).eq('id', editing.id);
    else await supabase.from('partners').insert(row);
    setBusy(false);
    setEditing(null);
    load();
  }

  async function toggle(p: Partner, active: boolean) {
    await supabase.from('partners').update({ active }).eq('id', p.id);
    load();
  }

  async function remove(p: Partner) {
    if (!confirm(`Remover o parceiro "${p.name}"?`)) return;
    await supabase.from('partners').delete().eq('id', p.id);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Parceiros e anúncios</h2>
          <p>Anúncios intercalados automaticamente entre as cenas da TV. Prioridade define a frequência.</p>
        </div>
        <button className="btn" onClick={() => setEditing({ ...empty })}>Novo parceiro</button>
      </div>

      {loading ? <div className="empty"><div className="spin" style={{ margin: '0 auto' }} /></div> : list.length === 0 ? (
        <div className="empty"><b>Nenhum parceiro</b>Cadastre anunciantes para exibi-los na programação.</div>
      ) : list.map((p) => (
        <div className="list-row" key={p.id}>
          <span className="dot" style={{ marginTop: 0 }} />
          {p.logo_url && <img src={p.logo_url} alt="" style={{ height: 34, borderRadius: 8, objectFit: 'contain', background: '#fff' }} />}
          <div style={{ minWidth: 140 }}>
            <b>{p.name}</b>
            <div className="muted">{p.message || 'Sem mensagem'}</div>
          </div>
          <span className={PRIO_CLASS[p.priority]}>{PRIO_LABEL[p.priority]}</span>
          <span className="chip gray">{p.display_sec}s</span>
          <span className="chip gray">{p.views} exibições</span>
          <span className="chip gray">{p.whatsapp ? 'WhatsApp ' + p.whatsapp : 'Sem contato'}</span>
          <span className="grow" />
          <Toggle on={p.active} onChange={(v) => toggle(p, v)} />
          <button className="icon-btn" title="Editar" onClick={() => setEditing(p)}><Pencil /></button>
          <button className="icon-btn" title="Remover" onClick={() => remove(p)}><Trash /></button>
        </div>
      ))}

      {editing && (
        <Modal title={editing.id ? 'Editar parceiro' : 'Novo parceiro'} onClose={() => setEditing(null)} footer={
          <>
            <button className="btn ghost" onClick={() => setEditing(null)}>Cancelar</button>
            <span className="grow" />
            <button className="btn" disabled={busy || !editing.name?.trim()} onClick={save}>{busy ? 'Salvando...' : 'Salvar parceiro'}</button>
          </>
        }>
          <Field label="Nome do parceiro">
            <input className="input" value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Padaria Central" />
          </Field>
          <Field label="Mensagem do anúncio">
            <input className="input" value={editing.message || ''} onChange={(e) => setEditing({ ...editing, message: e.target.value })} placeholder="Confira as promoções do dia!" />
          </Field>
          <div className="row">
            <div className="field grow" style={{ minWidth: 160 }}>
              <label>WhatsApp</label>
              <input className="input" value={editing.whatsapp || ''} onChange={(e) => setEditing({ ...editing, whatsapp: e.target.value })} placeholder="5511999999999" />
            </div>
            <div className="field" style={{ width: 120 }}>
              <label>Tempo (s)</label>
              <input className="input" type="number" min={2} max={120} value={editing.display_sec ?? 8} onChange={(e) => setEditing({ ...editing, display_sec: Number(e.target.value) || 8 })} />
            </div>
          </div>
          <Field label="Prioridade" hint="Premium aparece mais vezes; Padrão, menos vezes.">
            <div className="seg">
              {(['padrao', 'destaque', 'premium'] as Priority[]).map((pr) => (
                <button key={pr} className={(editing.priority || 'padrao') === pr ? 'on' : ''} onClick={() => setEditing({ ...editing, priority: pr })}>{PRIO_LABEL[pr]}</button>
              ))}
            </div>
          </Field>
          <Field label="Logo (opcional)">
            <UploadField
              accept="image/*" label="PNG, JPG, WEBP, SVG, GIF" value={editing.logo_url || ''}
              onUploaded={(url) => setEditing({ ...editing, logo_url: url })}
            />
          </Field>
          <div className="row" style={{ marginBottom: 14 }}>
            <span className="muted">Ativo</span>
            <Toggle on={editing.active ?? true} onChange={(v) => setEditing({ ...editing, active: v })} />
          </div>
        </Modal>
      )}
    </>
  );
}
