-- Poke KBT · Fase 4: fotos de perfil.
-- Dónde: Supabase > SQL Editor > New query > pegar TODO > Run. Es repetible.
--
-- La foto pequeña (128 px, ~9 KB como máximo) se guarda en la fila del miembro.
-- La grande (~90 KB como máximo) va a un cajón PRIVADO de Storage llamado "fotos",
-- que la web crea sola la primera vez que alguien sube una foto.
alter table public.members add column if not exists avatar text;     -- data:image/...;base64 (pequeña)
alter table public.members add column if not exists avatar_v bigint; -- versión: cambia en cada subida
