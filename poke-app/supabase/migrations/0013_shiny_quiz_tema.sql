-- Poke KBT · Shiny hunting, quiz de adivinar el Pokémon y tema de color por miembro.
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Es repetible: puedes ejecutarlo varias veces sin romper nada.
--
--   members.theme → tema de color del miembro ('' = Rojo Poké Ball, 'auto' = según su favorito, o un tipo: fire, water…)
--   shiny_hunts   → cacerías shiny (varias por miembro): Pokémon, juego, método, encuentros, y si ya se consiguió
--   quiz_runs     → partidas del quiz por sprite o grito (10 preguntas) para el ranking del grupo
-- RLS activado y sin políticas: solo el servidor de la web puede leer y escribir.

alter table public.members add column if not exists theme text not null default '';

create table if not exists public.shiny_hunts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  pokemon int not null,                              -- número de Pokédex nacional
  game text not null default '',
  method text not null default 'random',
  charm boolean not null default false,              -- Amuleto Iris
  count int not null default 0,                      -- encuentros
  note text not null default '',
  found_at timestamptz,                              -- null = sigue en marcha
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shiny_hunts_member on public.shiny_hunts(member_id, created_at desc);

create table if not exists public.quiz_runs (
  member_id uuid not null references public.members(id) on delete cascade,
  seed text not null,
  mode text not null,                                -- sprite, pixel, blur, cry
  score int not null default 0,                      -- aciertos (0 a 10)
  ms int not null default 0,                         -- tiempo total en milisegundos
  created_at timestamptz not null default now(),
  primary key (member_id, seed)
);
create index if not exists quiz_runs_mode on public.quiz_runs(mode, score desc, ms);

alter table public.shiny_hunts enable row level security;
alter table public.quiz_runs enable row level security;
revoke all on public.shiny_hunts, public.quiz_runs from anon, authenticated;
grant select, insert, update, delete on public.shiny_hunts, public.quiz_runs to service_role;
