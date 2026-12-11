export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Las cuentas usan nombre de usuario; Supabase necesita un email, así que generamos uno interno. */
export const MEMBER_EMAIL_DOMAIN = "miembros.pokekbt.app";
export const usernameToEmail = (username: string) => `${username.trim().toLowerCase()}@${MEMBER_EMAIL_DOMAIN}`;
