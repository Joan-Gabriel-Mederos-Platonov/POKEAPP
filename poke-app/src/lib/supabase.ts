// Poke KBT · src/lib/supabase.ts
// Único cliente de Supabase de la web. Usa la clave secreta y SOLO se usa en el servidor:
// el navegador nunca habla con Supabase directamente.
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

declare global {
  // eslint-disable-next-line no-var
  var __POKE_SUPABASE: SupabaseClient | undefined;
}

export function db(): SupabaseClient {
  if (globalThis.__POKE_SUPABASE) return globalThis.__POKE_SUPABASE;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en Vercel.");
  globalThis.__POKE_SUPABASE = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  return globalThis.__POKE_SUPABASE;
}

export const isConfigured = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && (process.env.MEMBER_SECRET ?? "").length >= 16);

/** Supabase devuelve como mucho 1000 filas por consulta: esto pagina hasta traerlas todas. */
export async function fetchAll<T>(table: string, columns = "*", orderBy = "created_at"): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from(table).select(columns).order(orderBy).range(from, from + 999);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}

/** Mensaje claro si falta ejecutar el SQL. */
export function isMissingTable(error: { code?: string; message?: string } | null | undefined) {
  return !!error && (error.code === "PGRST205" || error.code === "42P01" || /does not exist|schema cache/i.test(error.message ?? ""));
}
export const MISSING_SQL = "Falta ejecutar poke-app/supabase/migrations/0003_miembros.sql en Supabase > SQL Editor.";
