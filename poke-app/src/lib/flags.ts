// Poke KBT · src/lib/flags.ts
// Banderas de la web guardadas en site_flags:
//   maintenance = '1'  → web cerrada (solo la ve el administrador)
//   members_only = '0' → cualquiera ve los datos; si no existe la fila, por defecto SOLO MIEMBROS.
import "server-only";
import { db } from "./supabase";
import { ADMIN_VIEW_COOKIE, SESSION_COOKIE, readAdminViewToken, readSessionToken } from "./security";

export type Flags = { maintenance: boolean; membersOnly: boolean };
export type Access = "ok" | "maintenance" | "locked";

declare global {
  // eslint-disable-next-line no-var
  var __POKE_FLAGS: { at: number; flags: Flags } | undefined;
}
const CACHE_MS = 15_000;

/** Lee las banderas (caché en memoria de 15 s para no consultar en cada visita). */
export async function getFlags(fresh = false): Promise<Flags> {
  const c = globalThis.__POKE_FLAGS;
  if (!fresh && c && Date.now() - c.at < CACHE_MS) return c.flags;
  try {
    const { data, error } = await db().from("site_flags").select("key, value").in("key", ["maintenance", "members_only"]);
    if (error) throw error;
    const map = new Map((data ?? []).map((r) => [r.key as string, r.value as string]));
    const flags = { maintenance: map.get("maintenance") === "1", membersOnly: map.get("members_only") !== "0" };
    globalThis.__POKE_FLAGS = { at: Date.now(), flags };
    return flags;
  } catch {
    // Si no se puede leer, lo más seguro: solo miembros, web abierta
    return { maintenance: false, membersOnly: true };
  }
}

export async function setFlag(key: "maintenance" | "members_only", value: boolean) {
  const { error } = await db().from("site_flags").upsert({ key, value: value ? "1" : "0" });
  if (error) throw error;
  globalThis.__POKE_FLAGS = undefined;
}

const readCookie = (header: string | null, name: string) => {
  const raw = header?.split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
  return raw ? decodeURIComponent(raw) : null;
};
const safe = (fn: () => boolean) => { try { return fn(); } catch { return false; } };

/**
 * ¿Puede esta persona ver datos? En este orden: administrador → sí; mantenimiento → no;
 * si no es "solo miembros" → sí; con sesión de miembro → sí; si no → no.
 * (La sesión se comprueba aquí solo por firma; las rutas que actúan como miembro la verifican contra la base de datos.)
 */
export async function canSeeData(cookieHeader: string | null): Promise<{ access: Access; adminView: boolean; flags: Flags }> {
  const flags = await getFlags();
  const adminView = safe(() => readAdminViewToken(readCookie(cookieHeader, ADMIN_VIEW_COOKIE)));
  if (adminView) return { access: "ok", adminView, flags };
  if (flags.maintenance) return { access: "maintenance", adminView, flags };
  if (!flags.membersOnly) return { access: "ok", adminView, flags };
  const member = safe(() => readSessionToken(readCookie(cookieHeader, SESSION_COOKIE)) !== null);
  return { access: member ? "ok" : "locked", adminView, flags };
}

/** Respuesta estándar de una ruta de datos cuando no se puede ver: un aviso, sin ningún dato. */
export const deniedBody = (access: Access) => (access === "maintenance" ? { maintenance: true } : { locked: true });
