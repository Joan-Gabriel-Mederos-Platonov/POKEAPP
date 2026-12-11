-- Poke KBT · Permisos explícitos de las tablas.
-- Los proyectos nuevos de Supabase ya no dan permisos automáticos a las tablas que creas,
-- así que hay que concederlos a mano. Ejecuta este archivo en Supabase > SQL Editor > Run.
-- (Se puede ejecutar varias veces sin problema.)

grant usage on schema public to anon, authenticated, service_role;

-- La web (clave secreta) puede hacer de todo: altas, códigos y administración
grant select, insert, update, delete on public.profiles, public.invite_codes to service_role;

-- Los miembros con sesión: leer perfiles y editar el suyo (las columnas y filas las limitan las políticas)
grant select on public.profiles to authenticated;
grant update (display_name, phrase, favorite_pokemon, favorite_type, avatar_url, avatar_pokemon, tag_text, tag_color, dream_team)
  on public.profiles to authenticated;

-- Códigos: solo los ve el administrador (lo controla la política "admin gestiona codigos")
grant select, insert, update, delete on public.invite_codes to authenticated;

grant execute on function public.is_admin(), public.is_member() to authenticated, service_role;
