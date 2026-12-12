-- Poke KBT · Intercambios: lista «busco / ofrezco» entre miembros.
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Es repetible: puedes ejecutarlo varias veces sin romper nada.
--
-- Crea 1 tabla:
--   trades → anuncios de intercambio (kind: busco | ofrezco), con Pokémon, juego y nota. status: open | closed.
-- Igual que el resto: RLS activado y sin políticas. Solo el servidor de la web puede leer y escribir.

create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  kind text not null default 'busco',               -- busco | ofrezco
  pokemon integer not null,                         -- id del Pokémon (el mismo que en el Pokédex)
  game text not null default '',
  note text not null default '',
  shiny boolean not null default false,
  status text not null default 'open',              -- open | closed
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists trades_created on public.trades(created_at desc);
create index if not exists trades_member on public.trades(member_id);

alter table public.trades enable row level security;
revoke all on public.trades from anon, authenticated;
grant select, insert, update, delete on public.trades to service_role;
