import { useEffect, useState } from 'react';
import { supabase, ENV_MISSING } from './lib/supabase';
import Login from './components/Login';
import Panel from './components/Panel';
import TVPlayer from './components/tv/TVPlayer';
import Setup from './components/Setup';
import type { Session } from '@supabase/supabase-js';

function getRoute(): string {
  return window.location.hash.replace(/^#\/?/, '');
}

export default function App() {
  const [route, setRoute] = useState(getRoute());
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const onHash = () => setRoute(getRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (ENV_MISSING) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // ROTA DA TV: sempre mostra SOMENTE a tela de exibicao, antes de qualquer
  // verificacao de login/sessao/chaves. O painel so existe fora dela.
  const tvMatch = route.match(/^tv\/([A-Za-z0-9]+)/);
  if (tvMatch) return <TVPlayer code={tvMatch[1].toUpperCase()} />;

  if (ENV_MISSING) return <Setup />;

  if (session === undefined) {
    return (
      <div className="login-page"><div style={{ textAlign: 'center' }}>
        <div className="login-logo">N</div><div className="spin" style={{ margin: '0 auto' }} />
      </div></div>
    );
  }

  return session ? <Panel session={session} /> : <Login />;
}
