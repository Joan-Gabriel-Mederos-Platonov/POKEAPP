// Poke KBT · src/lib/auth.ts
// Quién hace cada petición: miembro con sesión, administrador o tarea automática (cron).
import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { db, isConfigured } from "./supabase";
import { SESSION_COOKIE, readSessionToken, safeEqual } from "./security";
import { PUBLIC_COLUMNS, type Profile } from "./profile";

/** IP del visitante (Vercel la pone en x-forwarded-for). */
export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "desconocida";
}

/** Administrador: cabecera x-admin-password igual a ADMIN_PASSWORD (comparación en tiempo constante). */
export function isAdmin(req: Request): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  const given = req.headers.get("x-admin-password");
  if (!expected || !given) return false;
  return safeEqual(given, expected);
}

/** Tarea automática: Authorization: Bearer <CRON_SECRET> o ?key=<CRON_SECRET>. */
export function isCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const key = new URL(req.url).searchParams.get("key") ?? "";
  return (bearer !== "" && safeEqual(bearer, secret)) || (key !== "" && safeEqual(key, secret));
}

type MemberRow = Profile & { pw_hash: string | null };

/** Comprueba la cookie (firma, caducidad) y que la contraseña no haya cambiado desde entonces. */
async function memberFromToken(token: string | undefined | null): Promise<MemberRow | null> {
  const p = readSessionToken(token);
  if (!p) return null;
  const { data } = await db().from("members").select(`${PUBLIC_COLUMNS}, pw_hash`).eq("id", p.i).maybeSingle();
  const m = data as MemberRow | null;
  if (!m?.pw_hash || !safeEqual(m.pw_hash.slice(0, 12), p.h)) return null;
  return m;
}

/** Miembro de la petición actual (páginas del servidor). Memorizado por petición. */
export const getMember = cache(async (): Promise<Profile | null> => {
  if (!isConfigured()) return null;
  const store = await cookies();
  try {
    const m = await memberFromToken(store.get(SESSION_COOKIE)?.value);
    if (!m) return null;
    const { pw_hash: _omit, ...profile } = m;
    void _omit;
    return profile;
  } catch {
    return null;
  }
});

/** Miembro de una petición a la API (cookie o cabecera x-poke-token para una futura app). */
export async function memberFromRequest(req: Request): Promise<MemberRow | null> {
  const fromHeader = req.headers.get("x-poke-token");
  const fromCookie = req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  return memberFromToken(fromHeader ?? (fromCookie ? decodeURIComponent(fromCookie) : null));
}

/** Quién está mirando la página: miembro (verificado), vista de administrador y banderas. */
export const getViewer = cache(async () => {
  const { headers } = await import("next/headers");
  const { canSeeData } = await import("./flags");
  const h = await headers();
  const [gate, member] = await Promise.all([canSeeData(h.get("cookie")), getMember()]);
  // Solo miembros y la cookie ya no vale (p. ej. cambió la contraseña): fuera
  const access = gate.access === "ok" && gate.flags.membersOnly && !gate.adminView && !member ? "locked" : gate.access;
  return { member, adminView: gate.adminView, flags: gate.flags, access };
});
