export default function Setup() {
  return (
    <div className="setup-page">
      <div className="setup-card">
        <div className="login-logo">N</div>
        <h1 style={{ fontSize: 20, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>NEGRET'S INDOOR</h1>
        <p className="muted" style={{ textAlign: 'center', marginBottom: 18 }}>
          Faltam as chaves do Supabase para o sistema funcionar.
        </p>
        <ol style={{ fontSize: 14, lineHeight: 1.8, paddingLeft: 20 }}>
          <li>No painel do Supabase, execute o arquivo <code>sql/supabase_migration.sql</code>.</li>
          <li>Crie o arquivo <code>.env</code> na raiz do projeto (copie de <code>.env.example</code>).</li>
          <li>Preencha:<br />
            <code>VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co</code><br />
            <code>VITE_SUPABASE_ANON_KEY=sua-chave-anon</code>
          </li>
          <li>Na Vercel, adicione as mesmas variáveis em Settings / Environment Variables.</li>
        </ol>
      </div>
    </div>
  );
}
