-- Poke KBT · Ranking de combates y torneos entre miembros.
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Es repetible: puedes ejecutarlo varias veces sin romper nada.
--
-- Crea 4 tablas y 1 columna:
--   battle_results      → un resumen por combate terminado (sobrevive a la limpieza de "battles")
--   tournaments         → torneos de eliminatoria directa
--   tournament_players  → inscritos en cada torneo
--   tournament_matches  → los emparejamientos del cuadro (cada uno enlaza a un combate)
--   battles.match_id    → columna nueva: a qué emparejamiento de torneo pertenece un combate
-- Igual que el resto: RLS activado y sin políticas. Solo el servidor de la web puede leer y escribir.

create table if not exists public.battle_results (
  battle_id uuid primary key,                       -- sin clave foránea: el combate se borra a los 30 días y el resumen se queda
  format text not null,
  p1_id uuid not null references public.members(id) on delete cascade,
  p2_id uuid not null references public.members(id) on delete cascade,
  winner_id uuid references public.members(id) on delete set null,   -- vacío = empate
  p1_species text not null default '',              -- Pokémon que sacó cada uno, separados por comas
  p2_species text not null default '',
  turns int not null default 0,
  tournament_id uuid,
  finished_at timestamptz not null default now()
);
create index if not exists battle_results_p1 on public.battle_results(p1_id, finished_at);
create index if not exists battle_results_p2 on public.battle_results(p2_id, finished_at);

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  format text not null default 'gen9randombattle',
  status text not null default 'open',              -- open | active | finished | cancelled
  creator_id uuid references public.members(id) on delete set null,
  max_players int not null default 8,
  rounds int not null default 0,
  winner_id uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tournaments_status on public.tournaments(status, created_at desc);

create table if not exists public.tournament_players (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (tournament_id, member_id)
);

create table if not exists public.tournament_matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round int not null,
  slot int not null,
  p1_id uuid references public.members(id) on delete set null,
  p2_id uuid references public.members(id) on delete set null,
  winner_id uuid references public.members(id) on delete set null,
  battle_id uuid,                                   -- combate en curso de este emparejamiento
  status text not null default 'pending',           -- pending (faltan rivales) | ready | done
  bye boolean not null default false,
  unique (tournament_id, round, slot)
);

alter table public.battles add column if not exists match_id uuid;

alter table public.battle_results enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_players enable row level security;
alter table public.tournament_matches enable row level security;
revoke all on public.battle_results, public.tournaments, public.tournament_players, public.tournament_matches from anon, authenticated;
grant select, insert, update, delete on public.battle_results, public.tournaments, public.tournament_players, public.tournament_matches to service_role;
