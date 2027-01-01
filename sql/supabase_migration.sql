-- ============================================================
-- NEGRET'S INDOOR - Migracao completa do Supabase
-- Cole este arquivo inteiro no SQL Editor do Supabase e execute.
-- Cria tabelas, colunas, politicas de acesso e o bucket "media".
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------------- TABELAS ----------------

create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  name text not null default 'Nova playlist',
  orientation text not null default 'landscape',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.tvs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  name text not null default 'TV',
  code text unique not null,
  orientation text not null default 'landscape',
  location text default '',
  playlist_id uuid references public.playlists(id) on delete set null,
  last_seen timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.scenes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  playlist_id uuid references public.playlists(id) on delete cascade,
  name text not null default 'Nova cena',
  type text not null default 'image',
  active boolean not null default true,
  duration_sec integer not null default 15,
  position integer not null default 0,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.tickers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  playlist_id uuid references public.playlists(id) on delete cascade,
  text text not null default '',
  source text not null default 'manual',
  direction text not null default 'left',
  pos text not null default 'bottom',
  angle integer not null default 0,
  speed integer not null default 80,
  font_family text not null default 'Inter',
  font_size integer not null default 42,
  color text not null default '#FFFFFF',
  bg_color text not null default '#111827',
  bg_opacity integer not null default 70,
  separator text not null default '  •  ',
  overlay boolean not null default false,
  active boolean not null default true,
  template text not null default 'classico',
  effect text not null default 'none',
  created_at timestamptz not null default now()
);

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  name text not null default 'Parceiro',
  whatsapp text default '',
  message text default '',
  logo_url text default '',
  display_sec integer not null default 8,
  priority text not null default 'padrao',
  active boolean not null default true,
  views bigint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_scenes_playlist on public.scenes(playlist_id);
create index if not exists idx_tickers_playlist on public.tickers(playlist_id);
create index if not exists idx_tvs_code on public.tvs(code);

-- ---------------- ROW LEVEL SECURITY ----------------

alter table public.playlists enable row level security;
alter table public.tvs enable row level security;
alter table public.scenes enable row level security;
alter table public.tickers enable row level security;
alter table public.partners enable row level security;

-- Playlists: leitura publica (a TV precisa ler), escrita so para logado
drop policy if exists "playlist read" on public.playlists;
create policy "playlist read" on public.playlists for select using (true);
drop policy if exists "playlist write" on public.playlists;
create policy "playlist write" on public.playlists for all to authenticated using (true) with check (true);

-- TVs: leitura publica por codigo, escrita so para logado, anon atualiza last_seen
drop policy if exists "tv read" on public.tvs;
create policy "tv read" on public.tvs for select using (true);
drop policy if exists "tv write" on public.tvs;
create policy "tv write" on public.tvs for all to authenticated using (true) with check (true);
drop policy if exists "tv heartbeat" on public.tvs;
create policy "tv heartbeat" on public.tvs for update to anon using (true) with check (true);
revoke update on public.tvs from anon;
grant update (last_seen) on public.tvs to anon;

-- Cenas: leitura publica, escrita so para logado
drop policy if exists "scene read" on public.scenes;
create policy "scene read" on public.scenes for select using (true);
drop policy if exists "scene write" on public.scenes;
create policy "scene write" on public.scenes for all to authenticated using (true) with check (true);

-- Letreiros: leitura publica, escrita so para logado
drop policy if exists "ticker read" on public.tickers;
create policy "ticker read" on public.tickers for select using (true);
drop policy if exists "ticker write" on public.tickers;
create policy "ticker write" on public.tickers for all to authenticated using (true) with check (true);

-- Parceiros: leitura publica, escrita logado, anon soma exibicoes
drop policy if exists "partner read" on public.partners;
create policy "partner read" on public.partners for select using (true);
drop policy if exists "partner write" on public.partners;
create policy "partner write" on public.partners for all to authenticated using (true) with check (true);
drop policy if exists "partner view count" on public.partners;
create policy "partner view count" on public.partners for update to anon using (true) with check (true);
revoke update on public.partners from anon;
grant update (views) on public.partners to anon;

-- ---------------- STORAGE (bucket media) ----------------

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects for select
  using (bucket_id = 'media');

drop policy if exists "media auth upload" on storage.objects;
create policy "media auth upload" on storage.objects for insert
  to authenticated with check (bucket_id = 'media');

drop policy if exists "media auth update" on storage.objects;
create policy "media auth update" on storage.objects for update
  to authenticated using (bucket_id = 'media') with check (bucket_id = 'media');

drop policy if exists "media auth delete" on storage.objects;
create policy "media auth delete" on storage.objects for delete
  to authenticated using (bucket_id = 'media');

-- ---------------- REALTIME (TV atualiza sem recarregar) ----------------

do $$ begin
  alter publication supabase_realtime add table public.scenes;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.playlists;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.tickers;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.tvs;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.partners;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- Pronto. Agora crie o usuario administrador em:
-- Authentication > Users > Add user > onegretth@gmail.com

-- ------------------------------------------------------------
-- Atualizacao para bases que ja rodaram a versao anterior:
-- modelo visual do letreiro (classico/claro/destaque/minimalista).
-- Rodar de novo este arquivo inteiro e seguro (tudo e idempotente).
-- ------------------------------------------------------------
alter table public.tickers add column if not exists template text not null default 'classico';
alter table public.tickers add column if not exists effect text not null default 'none';

-- Zonas laterais da TV (esquerda e direita), configuraveis por playlist
alter table public.playlists add column if not exists side_left jsonb;
alter table public.playlists add column if not exists side_right jsonb;

-- Rotacao fisica da tela da TV: 0 (Deitado) ou 90 (Totem), gravada sempre junto
-- com a orientacao. A TV deslogada pode girar pelo proprio botao.
alter table public.tvs add column if not exists rotation integer not null default 0;
revoke update on public.tvs from anon;
grant update (last_seen, rotation, orientation) on public.tvs to anon;
