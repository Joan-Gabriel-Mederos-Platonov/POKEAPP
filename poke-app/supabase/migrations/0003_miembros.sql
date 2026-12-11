-- Poke KBT · Fase de seguridad y cuentas de miembro.
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Es repetible: puedes ejecutarlo varias veces sin romper nada.
--
-- Qué hace:
--   1. Borra el sistema antiguo (tablas profiles e invite_codes, funciones y usuarios de Supabase Auth).
--   2. Crea las tablas nuevas: members (cuentas), site_flags (banderas) y meta (estado interno).
--   3. Activa RLS SIN políticas públicas: el navegador no puede leer ni escribir nada;
--      solo el servidor de la web, con la clave secreta.

-- 1. Limpieza del sistema antiguo -----------------------------------------
drop table if exists public.invite_codes cascade;
drop table if exists public.profiles cascade;
drop function if exists public.is_admin();
drop function if exists public.is_member();
drop policy if exists "subir mi avatar" on storage.objects;
drop policy if exists "cambiar mi avatar" on storage.objects;
drop policy if exists "borrar mi avatar" on storage.objects;
-- La web ya no usa Supabase Auth: borramos las cuentas de prueba que hubiera allí.
delete from auth.users;

-- 2. Tablas nuevas ---------------------------------------------------------
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  username_key text not null unique,          -- usuario en minúsculas, para buscar sin importar mayúsculas
  display_name text not null,
  pw_hash text,                                -- scrypt (hex). Vacío = aún no ha puesto contraseña
  pw_salt text,
  code_hash text,                              -- huella HMAC del código de un solo uso
  code_expires timestamptz,
  fails int not null default 0,
  locked_until timestamptz,
  bio text,
  tag_text text,
  tag_color text,
  favorite_pokemon int,
  favorite_type text,
  avatar_pokemon int,
  dream_team int[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.members add column if not exists bio text;
alter table public.members add column if not exists tag_text text;
alter table public.members add column if not exists tag_color text;
alter table public.members add column if not exists favorite_pokemon int;
alter table public.members add column if not exists favorite_type text;
alter table public.members add column if not exists avatar_pokemon int;
alter table public.members add column if not exists dream_team int[] not null default '{}';

create table if not exists public.site_flags (
  key text primary key,
  value text
);

create table if not exists public.meta (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

-- 3. Seguridad: RLS activado y sin políticas ---------------------------------
alter table public.members enable row level security;
alter table public.site_flags enable row level security;
alter table public.meta enable row level security;

revoke all on public.members, public.site_flags, public.meta from anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.members, public.site_flags, public.meta to service_role;
