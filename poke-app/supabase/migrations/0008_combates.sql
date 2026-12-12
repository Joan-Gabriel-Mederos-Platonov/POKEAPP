-- Poke KBT · Combates entre miembros.
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Es repetible: puedes ejecutarlo varias veces sin romper nada.
--
-- Crea 1 tabla:
--   battles → los combates entre miembros (retos abiertos, combates en curso y terminados)
-- El servidor guarda la lista de jugadas y vuelve a simular el combate con el motor de Showdown en cada turno.
-- Los combates terminados se borran solos a los 30 días para no llenar la base de datos.
-- Igual que el resto: RLS activado y sin políticas. Solo el servidor de la web puede leer y escribir.

create table if not exists public.battles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                        -- código corto para retar a alguien en concreto
  format text not null default 'gen9randombattle',
  status text not null default 'waiting',           -- waiting | active | finished | cancelled
  p1_id uuid not null references public.members(id) on delete cascade,
  p2_id uuid references public.members(id) on delete cascade,
  p1_team text not null default '',
  p2_team text not null default '',
  input_log text not null default '',               -- jugadas del combate (para volver a simularlo)
  log_p1 text not null default '',                  -- lo que ve cada jugador
  log_p2 text not null default '',
  req_p1 text,                                      -- lo que el motor pide a cada jugador ahora
  req_p2 text,
  winner_id uuid references public.members(id) on delete set null,
  turn int not null default 0,
  seq int not null default 0,                       -- cambia en cada jugada (evita pisarse)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists battles_status on public.battles(status, updated_at desc);
create index if not exists battles_p1 on public.battles(p1_id);
create index if not exists battles_p2 on public.battles(p2_id);

alter table public.battles enable row level security;
revoke all on public.battles from anon, authenticated;
grant select, insert, update, delete on public.battles to service_role;
