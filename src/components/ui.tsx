import React, { ErrorInfo, ReactNode, useState } from 'react';
import { uid } from '../lib/utils';
import { supabase, uploadMedia, uploadMediaAsJpeg } from '../lib/supabase';

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={'modal' + (wide ? ' wide' : '')}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="x-btn" onClick={onClose} aria-label="Fechar">✕</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" className={'toggle' + (on ? ' on' : '')} onClick={() => onChange(!on)} aria-pressed={on} />;
}

export function RangeRow({ label, value, min, max, step, unit, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void;
}) {
  return (
    <div className="range-row" style={{ marginBottom: 8 }}>
      <span className="hint" style={{ width: 90, flexShrink: 0 }}>{label}</span>
      <input type="range" min={min} max={max} step={step ?? 1} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="range-val">{value}{unit}</span>
    </div>
  );
}

export function UploadField({ accept, label, value, onUploaded, validate, asJpeg }: {
  accept: string; label: string; value: string; onUploaded: (url: string, file: File) => void; validate?: (f: File) => string | null; asJpeg?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const id = uid();

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setErr('');
    if (validate) {
      const v = validate(f);
      if (v) { setErr(v); return; }
    }
    setBusy(true);
    try {
      const url = asJpeg ? await uploadMediaAsJpeg(f) : await uploadMedia(f);
      onUploaded(url, f);
    } catch (ex: any) { setErr(ex.message || 'Falha no upload'); }
    setBusy(false);
    e.target.value = '';
  }

  return (
    <div className="upload-box">
      <input id={id} type="file" accept={accept} style={{ display: 'none' }} onChange={pick} />
      {busy ? (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'center' }}><div className="spin" /> Enviando...</div>
      ) : (
        <>
          <button type="button" className="btn ghost" onClick={() => document.getElementById(id)?.click()}>Selecionar arquivo</button>
          <div className="hint" style={{ marginTop: 8 }}>{label}</div>
        </>
      )}
      {err && <div className="err-msg" style={{ marginTop: 10 }}>{err}</div>}
      {value && <div className="hint" style={{ marginTop: 8, wordBreak: 'break-all' }}>{value}</div>}
    </div>
  );
}

export function ErrorBoundary({ children, onError }: { children: ReactNode; onError?: () => void }) {
  return <BoundaryCatch onError={onError}>{children}</BoundaryCatch>;
}

class BoundaryCatch extends React.Component<{ children: ReactNode; onError?: () => void }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch(_e: Error, _i: ErrorInfo) {
    console.error('[TV] slide com erro, pulando:', _e?.message || _e);
    if (this.props.onError) { try { this.props.onError(); } catch { /* segue */ } }
  }
  render() {
    if (this.state.err) {
      // quando o TVPlayer passa onError, o slide e pulado: nao mostra texto
      return this.props.onError ? null : <div className="zl-empty">Conteúdo indisponível</div>;
    }
    return this.props.children;
  }
}

export async function getUser(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export const Pencil = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.83 2.83 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg>
);
export const Trash = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
);
export const CopyIc = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
);
