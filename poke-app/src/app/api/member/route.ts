// Poke KBT · src/app/api/member/route.ts
// Cuentas de miembro: entrar, activar cuenta con código, cambiar contraseña, cerrar sesión y editar perfil.
import { isThemeValue } from "@/lib/theme";
import { db } from "@/lib/supabase";
import { memberFromRequest } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import {
  SESSION_COOKIE, createSessionToken, hashCode, hashPassword, safeEqual, sessionCookieOptions, validPassword, verifyPassword, PW_MIN, PW_MAX,
} from "@/lib/security";
import { TAG_COLORS, sanitizeBio, sanitizeName, sanitizeTag, validColor } from "@/lib/profile";
import { TYPES } from "@/lib/pokemon";
import { getFlags } from "@/lib/flags";
import { LARGE_MAX, SMALL_MAX, parseImage, removeLarge, saveLarge } from "@/lib/avatar";
import index from "@/data/pokedex-index.json";

export const dynamic = "force-dynamic";

const MAX_FAILS = 5;
const LOCK_MIN = 10;
const BAD_LOGIN = "Usuario o contraseña incorrectos.";
const BAD_CODE = "Usuario o código incorrectos, o el código ha caducado.";
const VALID_IDS = new Set((index as { id: number }[]).map((p) => p.id));
const pokemonOrNull = (v: unknown) => (typeof v === "number" && VALID_IDS.has(v) ? v : null);

type AccountRow = {
  id: string; pw_hash: string | null; pw_salt: string | null; code_hash: string | null; code_expires: string | null;
  fails: number; locked_until: string | null;
};

async function findAccount(username: unknown): Promise<AccountRow | null> {
  if (typeof username !== "string" || !username.trim()) return null;
  const { data, error } = await db().from("members")
    .select("id, pw_hash, pw_salt, code_hash, code_expires, fails, locked_until")
    .eq("username_key", username.trim().toLowerCase()).maybeSingle();
  if (error) throw error;
  return data as AccountRow | null;
}

const isLocked = (a: AccountRow) => a.locked_until && new Date(a.locked_until) > new Date();

async function registerFail(a: AccountRow) {
  const fails = a.fails + 1;
  const locked_until = fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MIN * 60000).toISOString() : a.locked_until;
  await db().from("members").update({ fails: fails >= MAX_FAILS ? 0 : fails, locked_until }).eq("id", a.id);
}

function withSession(memberId: string, pwHash: string, data: Record<string, unknown> = {}) {
  const { token, maxAge } = createSessionToken(memberId, pwHash);
  const res = ok(data);
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(maxAge));
  return res;
}

export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const action = body.action;

    if ((action === "login" || action === "activate") && (await getFlags()).maintenance) {
      return fail("La web está en mantenimiento. Vuelve en un rato.", 503);
    }

    if (action === "login") {
      const a = await findAccount(body.username);
      if (!a || typeof body.password !== "string") return fail(BAD_LOGIN, 401);
      if (isLocked(a)) return fail(BAD_LOGIN + " Si has fallado varias veces, espera 10 minutos.", 401);
      if (!(await verifyPassword(body.password, a.pw_hash, a.pw_salt))) {
        await registerFail(a);
        return fail(BAD_LOGIN, 401);
      }
      if (a.fails || a.locked_until) await db().from("members").update({ fails: 0, locked_until: null }).eq("id", a.id);
      return withSession(a.id, a.pw_hash!);
    }

    if (action === "activate") {
      // Primera vez o "he olvidado la contraseña": usuario + código de un solo uso + contraseña nueva
      if (!validPassword(body.password)) return fail(`La contraseña debe tener entre ${PW_MIN} y ${PW_MAX} caracteres.`);
      const a = await findAccount(body.username);
      if (!a || typeof body.code !== "string") return fail(BAD_CODE, 401);
      if (isLocked(a)) return fail(BAD_CODE + " Si has fallado varias veces, espera 10 minutos.", 401);
      const valid = a.code_hash && a.code_expires && new Date(a.code_expires) > new Date() && safeEqual(hashCode(body.code), a.code_hash);
      if (!valid) {
        await registerFail(a);
        return fail(BAD_CODE, 401);
      }
      const { hash, salt } = await hashPassword(body.password);
      const { error } = await db().from("members").update({
        pw_hash: hash, pw_salt: salt, code_hash: null, code_expires: null, fails: 0, locked_until: null, updated_at: new Date().toISOString(),
      }).eq("id", a.id);
      if (error) throw error;
      return withSession(a.id, hash);
    }

    if (action === "logout") {
      const res = ok();
      res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
      return res;
    }

    // A partir de aquí, todo necesita sesión válida
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para hacer esto.", 401);

    if (action === "change_password") {
      if (!validPassword(body.password)) return fail(`La contraseña nueva debe tener entre ${PW_MIN} y ${PW_MAX} caracteres.`);
      const { data } = await db().from("members").select("pw_hash, pw_salt").eq("id", me.id).single();
      if (typeof body.current !== "string" || !(await verifyPassword(body.current, data?.pw_hash ?? null, data?.pw_salt ?? null))) {
        return fail("La contraseña actual no es correcta.", 401);
      }
      const { hash, salt } = await hashPassword(body.password);
      const { error } = await db().from("members").update({ pw_hash: hash, pw_salt: salt, updated_at: new Date().toISOString() }).eq("id", me.id);
      if (error) throw error;
      // La sesión nueva sustituye a la actual; las de otros dispositivos dejan de valer
      return withSession(me.id, hash, { message: "Contraseña cambiada. Se ha cerrado la sesión en tus otros dispositivos." });
    }

    if (action === "profile") {
      const name = sanitizeName(body.display_name);
      if (!name) return fail("El nombre visible no es válido.");
      const bio = sanitizeBio(body.bio);
      if (!bio.ok) return fail(bio.error);
      const favorite_type = TYPES.some((t) => t.id === body.favorite_type) ? body.favorite_type : null;
      const { error } = await db().from("members").update({
        display_name: name, bio: bio.value, favorite_type,
        favorite_pokemon: pokemonOrNull(body.favorite_pokemon), avatar_pokemon: pokemonOrNull(body.avatar_pokemon),
        updated_at: new Date().toISOString(),
      }).eq("id", me.id);
      if (error) throw error;
      return ok({ message: "Perfil guardado." });
    }

    if (action === "theme") {
      if (!isThemeValue(body.theme)) return fail("Tema no válido.");
      const { error } = await db().from("members").update({ theme: body.theme }).eq("id", me.id);
      if (error) throw error;
      return ok({ message: "Tema guardado." });
    }

    if (action === "tag") {
      const tag = sanitizeTag(body.text);
      if (!tag.ok) return fail(tag.error);
      const color = validColor(body.color) ? body.color : TAG_COLORS[0];
      const { error } = await db().from("members").update({ tag_text: tag.value, tag_color: tag.value ? color : null }).eq("id", me.id);
      if (error) throw error;
      return ok({ message: tag.value ? "Etiqueta guardada." : "Etiqueta quitada." });
    }

    if (action === "avatar") {
      const small = parseImage(body.small, SMALL_MAX);
      const large = parseImage(body.large, LARGE_MAX);
      if (!small || !large) return fail("Imagen no válida o demasiado grande. Prueba con otra.");
      await saveLarge(me.id, large);
      const avatar_v = Date.now();
      const { error } = await db().from("members").update({ avatar: body.small, avatar_v }).eq("id", me.id);
      if (error) throw error;
      return ok({ message: "Foto actualizada.", avatar_v });
    }

    if (action === "remove_avatar") {
      await removeLarge(me.id);
      const { error } = await db().from("members").update({ avatar: null, avatar_v: null, avatar_pokemon: null }).eq("id", me.id);
      if (error) throw error;
      return ok({ message: "Foto quitada." });
    }

    if (action === "team") {
      const ids = Array.isArray(body.ids) ? body.ids.map(pokemonOrNull).filter((x): x is number => x !== null).slice(0, 6) : [];
      const { error } = await db().from("members").update({ dream_team: ids }).eq("id", me.id);
      if (error) throw error;
      return ok({ message: "Equipo favorito guardado." });
    }

    return fail("Acción no válida.");
  } catch (e) {
    return serverError(e, "cuentas de miembros");
  }
}
