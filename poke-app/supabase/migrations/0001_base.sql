-- Poke KBT · Fase 1: miembros, códigos de alta y perfiles.
-- Ejecuta este archivo entero en Supabase > SQL Editor > New query > Run.

-- Perfiles de miembro (uno por usuario de Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(display_name) between 1 and 24),
  phrase text check (char_length(phrase) <= 60),
  favorite_pokemon int,
  favorite_type text,
  avatar_url text,
  avatar_pokemon int,
  tag_text text check (char_length(tag_text) <= 6),
  tag_color text check (tag_color ~ '^#[0-9a-fA-F]{6}$'),
  dream_team int[] not null default '{}' check (cardinality(dream_team) <= 6),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Códigos de alta que genera el administrador
create table if not exists public.invite_codes (
  code text primary key,
  note text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,
  revoked boolean not null default false
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Miembro = usuario con perfil creado (solo se crea con un código de alta)
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

alter table public.profiles enable row level security;
alter table public.invite_codes enable row level security;

-- Cualquier miembro con sesión ve los perfiles de los demás
drop policy if exists "miembros ven perfiles" on public.profiles;
create policy "miembros ven perfiles" on public.profiles for select to authenticated using (public.is_member());

-- Cada uno edita solo su perfil y solo estas columnas (nunca is_admin ni username)
drop policy if exists "editar mi perfil" on public.profiles;
create policy "editar mi perfil" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (display_name, phrase, favorite_pokemon, favorite_type, avatar_url, avatar_pokemon, tag_text, tag_color, dream_team)
  on public.profiles to authenticated;

-- Solo el administrador ve y gestiona los códigos
drop policy if exists "admin gestiona codigos" on public.invite_codes;
create policy "admin gestiona codigos" on public.invite_codes for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Fotos de perfil: carpeta pública "avatars", cada uno sube solo a su carpeta
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "subir mi avatar" on storage.objects;
create policy "subir mi avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "cambiar mi avatar" on storage.objects;
create policy "cambiar mi avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "borrar mi avatar" on storage.objects;
create policy "borrar mi avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Permisos explícitos (los proyectos nuevos de Supabase no los dan automáticamente)
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.profiles, public.invite_codes to service_role;
grant select on public.profiles to authenticated;
grant update (display_name, phrase, favorite_pokemon, favorite_type, avatar_url, avatar_pokemon, tag_text, tag_color, dream_team)
grant select, insert, update, delete on public.invite_codes to authenticated;
grant execute on function public.is_admin(), public.is_member() to authenticated, service_role;
