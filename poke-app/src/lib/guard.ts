// Poke KBT · src/lib/guard.ts
// Freno contra quien intenta adivinar la contraseña de administrador:
// máximo 8 fallos en 15 minutos por IP. Solo escribe en la base de datos cuando alguien falla.
import "server-only";
import { db } from "./supabase";
import { clientIp, isAdmin } from "./auth";

const MAX_FAILS = 8;
const WINDOW_MS = 15 * 60 * 1000;
export const TOO_MANY = "Demasiados intentos. Espera unos minutos.";

/** Devuelve "ok", "blocked" (429) o "denied" (401). Toda ruta que acepta admin llama primero a esto. */
export async function adminGuard(req: Request): Promise<"ok" | "blocked" | "denied"> {
  const key = `admfail:${clientIp(req)}`;
  const { data } = await db().from("site_flags").select("value").eq("key", key).maybeSingle();
  const [failsStr, startStr] = String(data?.value ?? "0:0").split(":");
  let fails = Number(failsStr) || 0;
  let start = Number(startStr) || 0;
  const now = Date.now();
  if (now - start > WINDOW_MS) { fails = 0; start = now; }
  if (fails >= MAX_FAILS) return "blocked";

  if (isAdmin(req)) {
    if (data) await db().from("site_flags").delete().eq("key", key);
    return "ok";
  }
  await db().from("site_flags").upsert({ key, value: `${fails + 1}:${start || now}` });
  return fails + 1 >= MAX_FAILS ? "blocked" : "denied";
}
