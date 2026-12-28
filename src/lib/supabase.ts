import { createClient, SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta as any).env?.VITE_SUPABASE_URL as string | undefined;
const key = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY as string | undefined;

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
