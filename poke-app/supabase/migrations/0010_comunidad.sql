-- Poke KBT · Equipos compartidos y calendario del grupo.
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run.
-- Es repetible: puedes ejecutarlo varias veces sin romper nada.
--
-- Crea 4 tablas:
--   team_shares  → equipos publicados para que otros miembros los vean y copien (copia del texto, no enlaza al original)
--   team_votes   → un voto por miembro y equipo publicado
--   events       → quedadas, torneos y retos del calendario
--   event_rsvps  → quién va / quién no va a cada evento
-- Igual que el resto: RLS activado y sin políticas. Solo el servidor de la web puede leer y escribir.

create table if not exists public.team_shares (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  name text not null,
  format text not null default 'gen9ou',
  data text not null default '',
  note text not null default '',
  source_team_id uuid,                              -- equipo del teambuilder del que salió (para no publicarlo dos veces)
  created_at timestamptz not null default now()
);
create index if not exists team_shares_created on public.team_shares(created_at desc);
create index if not exists team_shares_member on public.team_shares(member_id);

create table if not exists public.team_votes (
  share_id uuid not null references public.team_shares(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (share_id, member_id)
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  kind text not null default 'quedada',             -- quedada | torneo | reto
  title text not null,
  description text not null default '',
  starts_at timestamptz not null,
  reminded boolean not null default false,          -- ya se avisó por Discord
  created_at timestamptz not null default now()
);
create index if not exists events_starts on public.events(starts_at);

create table if not exists public.event_rsvps (
  event_id uuid not null references public.events(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  going boolean not null default true,              -- true = voy, false = no voy
  created_at timestamptz not null default now(),
  primary key (event_id, member_id)
);

alter table public.team_shares enable row level security;
alter table public.team_votes enable row level security;
alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;
revoke all on public.team_shares, public.team_votes, public.events, public.event_rsvps from anon, authenticated;
grant select, insert, update, delete on public.team_shares, public.team_votes, public.events, public.event_rsvps to service_role;
