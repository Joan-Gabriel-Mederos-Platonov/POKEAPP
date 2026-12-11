-- Poke KBT · Fase 6: salud.
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run. Es repetible.
--
-- Dos funciones de solo lectura para el panel de salud:
--   pk_db_size()      → bytes que ocupa la base de datos (el plan gratis permite 500 MB)
--   pk_storage_size() → bytes que ocupan los archivos de Storage (el plan gratis permite 1 GB)
-- Solo las puede usar el servidor (service_role), nunca el navegador.

create or replace function public.pk_db_size()
returns bigint
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select pg_database_size(current_database());
$$;

create or replace function public.pk_storage_size()
returns bigint
language sql
stable
security definer
set search_path = public, storage, pg_catalog
as $$
  select coalesce(sum((metadata->>'size')::bigint), 0)::bigint from storage.objects;
$$;

revoke all on function public.pk_db_size() from public, anon, authenticated;
revoke all on function public.pk_storage_size() from public, anon, authenticated;
grant execute on function public.pk_db_size() to service_role;
grant execute on function public.pk_storage_size() to service_role;
