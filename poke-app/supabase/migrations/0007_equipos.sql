-- Poke KBT · Equipos del teambuilder.
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Es repetible: puedes ejecutarlo varias veces sin romper nada.
--
-- Crea 1 tabla:
--   teams → los equipos que cada miembro monta en el teambuilder
-- Igual que el resto: RLS activado y sin políticas. Solo el servidor de la web puede leer y escribir.

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  name text not null default 'Equipo sin nombre',
  format text not null default 'gen9ou',           -- formato de Showdown (gen9ou, gen9vgc…)
  data text not null default '',                   -- el equipo en texto de Showdown
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists teams_member on public.teams(member_id, updated_at desc);

alter table public.teams enable row level security;
revoke all on public.teams from anon, authenticated;
grant select, insert, update, delete on public.teams to service_role;
