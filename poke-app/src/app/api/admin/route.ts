// Poke KBT · src/app/api/admin/route.ts
// Panel de administración: comprobar contraseña, gestionar miembros y códigos de un solo uso.
// Siempre: primero el freno de intentos, luego la contraseña de admin.
import { db } from "@/lib/supabase";
import { adminGuard, TOO_MANY } from "@/lib/guard";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { CODE_DAYS, hashCode, newCode } from "@/lib/security";
import { TAG_COLORS, USERNAME_RE, sanitizeName, sanitizeTag, validColor } from "@/lib/profile";

export const dynamic = "force-dynamic";

type Row = {
  id: string; username: string; display_name: string; pw_hash: string | null; code_hash: string | null; code_expires: string | null;
  locked_until: string | null; tag_text: string | null; tag_color: string | null; created_at: string;
};

export async function POST(req: Request) {
  try {
    if (!process.env.ADMIN_PASSWORD) return fail("Falta ADMIN_PASSWORD en Vercel.", 500);
    const guard = await adminGuard(req);
    if (guard === "blocked") return fail(TOO_MANY, 429);
    if (guard === "denied") return fail("Contraseña de administrador incorrecta.", 401);

    const body = await readJson(req);
    const action = body.action;

    if (action === "check") return ok();

    if (action === "members") {
      const { data, error } = await db().from("members")
        .select("id, username, display_name, pw_hash, code_hash, code_expires, locked_until, tag_text, tag_color, created_at")
        .order("created_at");
      if (error) throw error;
      const now = new Date();
      const members = (data as Row[]).map((m) => ({
        id: m.id, username: m.username, display_name: m.display_name, created_at: m.created_at,
        tag_text: m.tag_text, tag_color: m.tag_color,
        has_password: Boolean(m.pw_hash),
        code_pending: Boolean(m.code_hash && m.code_expires && new Date(m.code_expires) > now),
        code_expires: m.code_hash ? m.code_expires : null,
        locked: Boolean(m.locked_until && new Date(m.locked_until) > now),
      }));
      return ok({ members });
    }

    if (action === "add_member") {
      const username = typeof body.username === "string" ? body.username.trim() : "";
      if (!USERNAME_RE.test(username)) return fail("El usuario debe tener de 3 a 20 caracteres: letras, números o _.");
      const display_name = sanitizeName(body.display_name) ?? username;
      const code = newCode();
      const { error } = await db().from("members").insert({
        username, username_key: username.toLowerCase(), display_name,
        code_hash: hashCode(code), code_expires: new Date(Date.now() + CODE_DAYS * 86400000).toISOString(),
      });
      if (error?.code === "23505") return fail("Ese usuario ya existe.");
      if (error) throw error;
      return ok({ code, message: `Miembro creado. Pásale a ${username} este código (vale ${CODE_DAYS} días, un solo uso).` });
    }

    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return fail("Falta el miembro.");

    if (action === "gen_code") {
      const code = newCode();
      const { data, error } = await db().from("members").update({
        code_hash: hashCode(code), code_expires: new Date(Date.now() + CODE_DAYS * 86400000).toISOString(), fails: 0, locked_until: null,
      }).eq("id", id).select("username").single();
      if (error) throw error;
      return ok({ code, message: `Código nuevo para ${data.username} (vale ${CODE_DAYS} días, un solo uso). Con él pone una contraseña nueva.` });
    }

    if (action === "cancel_code") {
      const { error } = await db().from("members").update({ code_hash: null, code_expires: null }).eq("id", id);
      if (error) throw error;
      return ok({ message: "Código anulado." });
    }

    if (action === "unlock") {
      const { error } = await db().from("members").update({ fails: 0, locked_until: null }).eq("id", id);
      if (error) throw error;
      return ok({ message: "Cuenta desbloqueada." });
    }

    if (action === "set_tag") {
      const tag = sanitizeTag(body.text);
      if (!tag.ok) return fail(tag.error);
      const color = validColor(body.color) ? body.color : TAG_COLORS[0];
      const { error } = await db().from("members").update({ tag_text: tag.value, tag_color: tag.value ? color : null }).eq("id", id);
      if (error) throw error;
      return ok({ message: tag.value ? "Etiqueta cambiada." : "Etiqueta borrada." });
    }

    if (action === "clear_profile") {
      const { error } = await db().from("members").update({ bio: null, tag_text: null, tag_color: null, avatar_pokemon: null }).eq("id", id);
      if (error) throw error;
      return ok({ message: "Frase, etiqueta y foto borradas." });
    }

    if (action === "remove_member") {
      const { error } = await db().from("members").delete().eq("id", id);
      if (error) throw error;
      return ok({ message: "Miembro eliminado." });
    }

    return fail("Acción no válida.");
  } catch (e) {
    return serverError(e);
  }
}
