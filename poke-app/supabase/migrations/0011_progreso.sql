-- Poke KBT · Pokédex personal (vistos y capturados).
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Es repetible: puedes ejecutarlo varias veces sin romper nada.
--
-- Crea 1 tabla:
--   dex_progress → los Pokémon que cada miembro ha visto y capturado (números de Pokédex nacional)
-- Los logros del perfil se calculan con los datos que ya existen; no necesitan tabla propia.
-- Igual que el resto: RLS activado y sin políticas. Solo el servidor de la web puede leer y escribir.

create table if not exists public.dex_progress (
  member_id uuid primary key references public.members(id) on delete cascade,
  seen text not null default '',                    -- números de Pokédex vistos (separados por comas)
  caught text not null default '',                  -- números de Pokédex capturados
  updated_at timestamptz not null default now()
);

alter table public.dex_progress enable row level security;
revoke all on public.dex_progress from anon, authenticated;
grant select, insert, update, delete on public.dex_progress to service_role;
