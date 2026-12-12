-- Poke KBT · Juegos: trivia semanal y "¿Quién es ese Pokémon?".
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Es repetible: puedes ejecutarlo varias veces sin romper nada.
--
-- Crea 2 tablas:
--   trivia_answers → las respuestas de cada miembro a la trivia de cada semana (para la clasificación)
--   guess_progress → los Pokémon que cada miembro ha adivinado en el juego de siluetas
-- Igual que el resto: RLS activado y sin políticas. Solo el servidor de la web puede leer y escribir.

create table if not exists public.trivia_answers (
  member_id uuid not null references public.members(id) on delete cascade,
  week text not null,                               -- semana, por ejemplo 2026-W50
  answers text not null default '',                 -- respuestas elegidas
  score int not null default 0,                     -- aciertos (0 a 5)
  created_at timestamptz not null default now(),
  primary key (member_id, week)
);

create table if not exists public.guess_progress (
  member_id uuid primary key references public.members(id) on delete cascade,
  found text not null default '',                   -- números de Pokédex adivinados
  updated_at timestamptz not null default now()
);

create index if not exists trivia_answers_week on public.trivia_answers(week, score desc);

alter table public.trivia_answers enable row level security;
alter table public.guess_progress enable row level security;
revoke all on public.trivia_answers, public.guess_progress from anon, authenticated;
grant select, insert, update, delete on public.trivia_answers, public.guess_progress to service_role;
