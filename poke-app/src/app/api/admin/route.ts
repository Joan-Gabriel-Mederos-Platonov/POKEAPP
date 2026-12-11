// Poke KBT · src/app/api/admin/route.ts
// Panel de administración: comprobar contraseña, gestionar miembros y códigos de un solo uso.
// Siempre: primero el freno de intentos, luego la contraseña de admin.
import { db } from "@/lib/supabase";
import { adminGuard, TOO_MANY } from "@/lib/guard";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { ADMIN_VIEW_COOKIE, CODE_DAYS, createAdminViewToken, hashCode, newCode, sessionCookieOptions } from "@/lib/security";
import { getFlags, setFlag } from "@/lib/flags";
import { removeLarge } from "@/lib/avatar";
import { getMeta, setMeta } from "@/lib/meta";
import { getHealth } from "@/lib/health";
import { problems, runAlerts, sendDiscord } from "@/lib/alerts";
import { KEEP, isSafeBackupName, listBackups, makeBackup, readBackup, restoreBackup } from "@/lib/backup";
import { TAG_COLORS, USERNAME_RE, sanitizeName, sanitizeTag, validColor } from "@/lib/profile";

export const dynamic = "force-dynamic";

type Row = {
  id: string; username: string; display_name: string; pw_hash: string | null; code_hash: string | null; code_expires: string | null;
  locked_until: string | null; tag_text: string | null; tag_color: string | null; created_at: string;
};

export async function POST(req: Request) {
  try {
    if (!process.env.ADMIN_PASSWORD) return fail("Falta ADMIN_PASSWORD en Vercel.", 500);
    const body = await readJson(req);
    const action = body.action;

    // Salir del panel: borra la vista de administrador (no necesita contraseña)
    if (action === "logout") {
      const res = ok();
      res.cookies.set(ADMIN_VIEW_COOKIE, "", sessionCookieOptions(0));
      return res;
    }

    const guard = await adminGuard(req);
    if (guard === "blocked") return fail(TOO_MANY, 429);
    if (guard === "denied") return fail("Contraseña de administrador incorrecta.", 401);

    if (action === "check") {
      // Además de comprobar la contraseña, deja una cookie para que el admin pueda ver la web en mantenimiento
      const { token, maxAge } = createAdminViewToken();
      const res = ok();
      res.cookies.set(ADMIN_VIEW_COOKIE, token, sessionCookieOptions(maxAge));
      return res;
    }

    if (action === "flags") {
      const flags = await getFlags(true);
      return ok({ flags });
    }

    if (action === "set_flag") {
      if (body.key !== "maintenance" && body.key !== "members_only") return fail("Bandera no válida.");
      await setFlag(body.key, body.value === true);
      const msg = body.key === "maintenance"
        ? (body.value ? "Web cerrada por mantenimiento. Solo tú puedes verla." : "Web abierta de nuevo.")
        : (body.value ? "Datos solo para miembros: activado." : "Datos solo para miembros: desactivado. Cualquiera con el enlace puede ver la web.");
      return ok({ message: msg, flags: await getFlags(true) });
    }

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

    // ── Salud y avisos ──
    if (action === "health") {
      const health = await getHealth();
      return ok({ health, problems: problems(health) });
    }

    if (action === "test_alert") {
      if (!process.env.DISCORD_WEBHOOK_URL) return fail("Falta DISCORD_WEBHOOK_URL en Vercel.");
      const sent = await sendDiscord("✅ **Poke KBT**: aviso de prueba desde el panel. Si lees esto, los avisos funcionan.");
      return sent ? ok({ message: "Aviso de prueba enviado a Discord." }) : fail("Discord no aceptó el aviso. Revisa la URL del webhook.");
    }

    if (action === "run_alerts") {
      const r = await runAlerts();
      return ok({ message: r.lines ? (r.sent ? `Revisión hecha: ${r.lines} aviso(s) enviados a Discord.` : "Revisión hecha, pero no se pudo avisar por Discord.") : "Revisión hecha: nada nuevo que avisar." });
    }

    if (action === "clear_error") {
      await setMeta("last_error", null);
      return ok({ message: "Último error borrado." });
    }

    // ── Copias de seguridad ──
    if (action === "backups") {
      const [files, last] = await Promise.all([listBackups(), getMeta("last_backup")]);
      return ok({ files, last, keep: KEEP, cron: Boolean(process.env.CRON_SECRET) });
    }

    if (action === "backup_now") {
      const info = await makeBackup();
      return ok({ message: `Copia hecha: ${info.rows} filas, ${(info.bytes / 1024).toFixed(1)} KB.` });
    }

    if (action === "backup_download") {
      if (!isSafeBackupName(body.name)) return fail("Copia no válida.");
      return ok({ data: await readBackup(body.name) });
    }

    if (action === "backup_restore") {
      if (body.confirm !== "RESTAURAR") return fail("Escribe RESTAURAR para confirmar.");
      const data = (isSafeBackupName(body.name) ? await readBackup(body.name) : body.data) as Parameters<typeof restoreBackup>[0] | undefined;
      if (!data) return fail("Elige una copia o un archivo.");
      try {
        const n = await restoreBackup(data);
        return ok({ message: `Copia restaurada: ${n} filas escritas.` });
      } catch (e) {
        if (e instanceof Error && e.message.startsWith("El archivo")) return fail(e.message);
        throw e;
      }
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
      await removeLarge(id);
      const { error } = await db().from("members").update({ bio: null, tag_text: null, tag_color: null, avatar_pokemon: null, avatar: null, avatar_v: null }).eq("id", id);
      if (error) throw error;
      return ok({ message: "Frase, etiqueta y foto borradas." });
    }

    if (action === "remove_member") {
      await removeLarge(id);
      const { error } = await db().from("members").delete().eq("id", id);
      if (error) throw error;
      return ok({ message: "Miembro eliminado." });
    }

    return fail("Acción no válida.");
  } catch (e) {
    return serverError(e, "panel de admin");
  }
}
