import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { APP_VERSION } from '../lib/utils';
import type { Session } from '@supabase/supabase-js';
import TvsPage from './TvsPage';
import PlaylistsPage from './PlaylistsPage';
import PartnersPage from './PartnersPage';

type Tab = 'tvs' | 'playlists' | 'partners';

const icons: Record<Tab, JSX.Element> = {
  tvs: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>,
  playlists: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>,
  partners: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
};

export default function Panel({ session }: { session: Session }) {
  const [tab, setTab] = useState<Tab>('playlists');

  async function logout() {
    await supabase.auth.signOut();
  }

  return (
    <div className="panel">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">N</div>
          <div className="brand-name">NEGRET'S INDOOR<span>MÍDIA INDOOR</span></div>
        </div>
        <button className={'nav-btn' + (tab === 'tvs' ? ' on' : '')} onClick={() => setTab('tvs')}>{icons.tvs} TVs / Players</button>
        <button className={'nav-btn' + (tab === 'playlists' ? ' on' : '')} onClick={() => setTab('playlists')}>{icons.playlists} Playlists e cenas</button>
        <button className={'nav-btn' + (tab === 'partners' ? ' on' : '')} onClick={() => setTab('partners')}>{icons.partners} Parceiros</button>
        <div className="sidebar-foot">
          <div className="sidebar-user">{session.user.email}</div>
          <div className="sidebar-user" style={{ paddingTop: 0 }}>versão {APP_VERSION}</div>
          <button
            className="btn ghost small"
            title="Apaga somente o cache do navegador (nada do banco) e recarrega"
            onClick={() => {
              Object.keys(localStorage).filter((k) => k.startsWith('negrets_')).forEach((k) => localStorage.removeItem(k));
              Object.keys(sessionStorage).filter((k) => k.startsWith('negrets_')).forEach((k) => sessionStorage.removeItem(k));
              location.reload();
            }}
          >
            Limpar cache e recarregar
          </button>
          <button className="btn ghost" onClick={logout}>Sair</button>
        </div>
      </aside>
      <main className="content">
        {tab === 'tvs' && <TvsPage />}
        {tab === 'playlists' && <PlaylistsPage />}
        {tab === 'partners' && <PartnersPage />}
      </main>
    </div>
  );
}
