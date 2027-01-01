import { createClient, SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta as any).env?.VITE_SUPABASE_URL as string | undefined;
const key = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY as string | undefined;

// Leitura REST direta, SEM cache do navegador: sempre nova do Supabase.
// Usada pela TV para nao receber configuracao velha.
// NAO adicionar parametros extras (como ?t=timestamp): o Supabase trata
// qualquer parametro desconhecido como filtro de coluna e recusa a leitura
// com erro 400 ("Could not find the 't' column"), e a TV ficaria carregando
// para sempre. O cache e desligado pelo proprio fetch (cache: 'no-store').
export async function restGet(table: string, params: Record<string, string>): Promise<any[]> {
  const qs = new URLSearchParams(params);
  const r = await fetch(`${url}/rest/v1/${table}?${qs.toString()}`, {
    cache: 'no-store',
    headers: { apikey: key || '', Authorization: `Bearer ${key || ''}` }
  });
  if (!r.ok) throw new Error(`REST ${table}: HTTP ${r.status}`);
  return r.json();
}

export const ENV_MISSING = !url || !key || url.includes('SEU-PROJETO') || key.includes('sua-chave');

export const supabase: SupabaseClient = createClient(
  ENV_MISSING ? 'https://placeholder.supabase.co' : url!,
  ENV_MISSING ? 'public-anon-key-placeholder' : key!
);

export const BUCKET = 'media';

export function genCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

const ALLOWED_IMG = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp'];

export async function uploadMedia(file: File): Promise<string> {
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: true });
  if (error) throw new Error('Falha no upload: ' + error.message);
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export function isImageFile(name: string): boolean {
  const ext = (name.split('.').pop() || '').toLowerCase();
  return ALLOWED_IMG.includes(ext);
}

// Upload de imagem de fundo convertendo para JPEG: TV Box nao abre WEBP
// direito, e JPEG e aceito por todos os navegadores de TV. Limite 1280px.
export async function uploadMediaAsJpeg(file: File, maxSide = 1280): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const el = new Image();
      el.onload = () => res(el);
      el.onerror = () => rej(new Error('imagem inválida'));
      el.src = objectUrl;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || maxSide) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || maxSide) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas indisponível');
    ctx.drawImage(img, 0, 0, w, h);
    const blob: Blob = await new Promise((res, rej) => {
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('falha ao converter para JPG'))), 'image/jpeg', 0.9);
    });
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
    if (error) throw new Error('Falha no upload: ' + error.message);
    return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function readMediaDuration(url: string, isVideo: boolean): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(isVideo ? 'video' : 'img') as HTMLVideoElement;
    el.preload = 'metadata';
    el.muted = true;
    const done = (d: number) => { clearTimeout(tout); resolve(d); };
    const tout = setTimeout(() => done(0), 15000);
    (el as HTMLVideoElement).onloadedmetadata = () => done(el.duration || 0);
    (el as HTMLVideoElement).onerror = () => done(0);
    el.src = url;
  });
}
