import { useState } from 'react';
import { supabase } from '../lib/supabase';

const EyeIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
  </svg>
);
const EyeOffIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);

export default function Login() {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setSent('');
    if (!email.trim() || !pass) { setErr('Informe e-mail e senha.'); return; }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass });
    setBusy(false);
    if (error) setErr('E-mail ou senha incorretos. Verifique e tente novamente.');
  }

  async function reset() {
    setErr(''); setSent('');
    if (!email.trim()) { setErr('Digite seu e-mail para receber o link de recuperação.'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (error) setErr('Falha ao enviar: ' + error.message);
    else setSent('Link de recuperação enviado para ' + email);
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="login-logo">N</div>
        <h1>NEGRET'S INDOOR</h1>
        <p className="login-sub">Painel administrativo de mídia indoor</p>
        {err && <div className="err-msg" style={{ marginBottom: 14 }}>{err}</div>}
        {sent && <div className="ok-msg" style={{ marginBottom: 14 }}>{sent}</div>}
        <div className="field">
          <label>E-mail</label>
          <input className="input" type="email" placeholder="voce@empresa.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        </div>
        <div className="field">
          <label>Senha</label>
          <div className="input-wrap">
            <input className="input" type={show ? 'text' : 'password'} placeholder="Sua senha" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" />
            <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>
              {show ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
        </div>
        <button className="btn block" disabled={busy} type="submit">{busy ? 'Entrando...' : 'Entrar'}</button>
        <button type="button" onClick={reset} style={{ background: 'none', border: 'none', margin: '14px auto 0', display: 'block', fontSize: 13, color: 'var(--gray)' }}>
          Esqueci minha senha
        </button>
      </form>
    </div>
  );
}
