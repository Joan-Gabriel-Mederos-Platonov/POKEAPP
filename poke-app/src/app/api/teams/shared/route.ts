// Poke KBT · src/app/api/teams/shared/route.ts
// Equipos compartidos: publicar un equipo propio, verlos, votar (un voto por miembro) y copiarlos a tu cuenta.
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest, isAdmin } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { TEAM_LIMITS, importTeam } from "@/lib/teams";

export const dynamic = "force-dynamic";

const MISSING = "Falta ejecutar el SQL de la comunidad (poke-app/supabase/migrations/0010_comunidad.sql) en Supabase > SQL Editor.";
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const MAX_SHARES = 20; // equipos publicados por miembro

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para ver los equipos compartidos.", 401);
    const body = await readJson(req);
    const action = body.action;

    if (action === "list") {
      const { data: shares, error } = await db().from("team_shares").select("id,member_id,name,format,data,note,created_at").order("created_at", { ascending: false }).limit(300);
      if (error) throw error;
      const rows = shares ?? [];
      const ids = rows.map((r) => r.id as string);
      const [vs, ms] = await Promise.all([
        ids.length ? db().from("team_votes").select("share_id,member_id").in("share_id", ids) : Promise.resolve({ data: [], error: null }),
        db().from("members").select("id,display_name").in("id", [...new Set(rows.map((r) => r.member_id as string))].length ? [...new Set(rows.map((r) => r.member_id as string))] : [me.id]),
      ]);
      if (vs.error) throw vs.error;
      if (ms.error) throw ms.error;
      const votes = (vs.data ?? []) as { share_id: string; member_id: string }[];
      const nm = new Map((ms.data ?? []).map((m) => [m.id as string, m.display_name as string]));
      const admin = isAdmin(req);
      return ok({
        teams: rows.map((r) => ({
          id: r.id, name: r.name, format: r.format, data: r.data, note: r.note, created_at: r.created_at,
          author: nm.get(r.member_id) ?? "Miembro", mine: r.member_id === me.id || admin,
          votes: votes.filter((v) => v.share_id === r.id).length, voted: votes.some((v) => v.share_id === r.id && v.member_id === me.id),
        })),
      });
    }

    if (action === "publish") {
      if (!uuid(body.teamId)) return fail("Ese equipo no existe.");
      const { data: t, error } = await db().from("teams").select("id,name,format,data").eq("id", body.teamId).eq("member_id", me.id).maybeSingle();
      if (error) throw error;
      if (!t) return fail("Ese equipo no existe.");
      if (importTeam(t.data).sets.length === 0) return fail("El equipo está vacío: añade algún Pokémon antes de publicarlo.");
      const note = typeof body.note === "string" ? body.note.replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, 300) : "";
      const { data: existing, error: e1 } = await db().from("team_shares").select("id").eq("member_id", me.id).eq("source_team_id", t.id).maybeSingle();
      if (e1) throw e1;
      if (existing) {
        // Ya estaba publicado: se actualiza con la versión actual (los votos se mantienen).
        const { error: e2 } = await db().from("team_shares").update({ name: t.name, format: t.format, data: t.data, note }).eq("id", existing.id);
        if (e2) throw e2;
        return ok({ id: existing.id, updated: true });
      }
      const { count, error: cErr } = await db().from("team_shares").select("id", { count: "exact", head: true }).eq("member_id", me.id);
      if (cErr) throw cErr;
      if ((count ?? 0) >= MAX_SHARES) return fail(`Puedes tener como mucho ${MAX_SHARES} equipos publicados. Retira alguno.`);
      const { data: row, error: e3 } = await db().from("team_shares").insert({ member_id: me.id, name: t.name, format: t.format, data: t.data, note, source_team_id: t.id }).select("id").single();
      if (e3) throw e3;
      return ok({ id: row.id });
    }

    if (action === "unpublish") {
      if (!uuid(body.id)) return fail("Ese equipo no existe.");
      const q = db().from("team_shares").delete().eq("id", body.id);
      const { error } = await (isAdmin(req) ? q : q.eq("member_id", me.id));
      if (error) throw error;
      return ok();
    }

    if (action === "vote") {
      if (!uuid(body.id)) return fail("Ese equipo no existe.");
      const { data: s, error } = await db().from("team_shares").select("id").eq("id", body.id).maybeSingle();
      if (error) throw error;
      if (!s) return fail("Ese equipo ya no está publicado.");
      if (body.on === false) {
        const { error: e2 } = await db().from("team_votes").delete().eq("share_id", body.id).eq("member_id", me.id);
        if (e2) throw e2;
      } else {
        const { error: e2 } = await db().from("team_votes").upsert({ share_id: body.id, member_id: me.id });
        if (e2) throw e2;
      }
      return ok();
    }

    if (action === "copy") {
      if (!uuid(body.id)) return fail("Ese equipo no existe.");
      const { data: s, error } = await db().from("team_shares").select("name,format,data").eq("id", body.id).maybeSingle();
      if (error) throw error;
      if (!s) return fail("Ese equipo ya no está publicado.");
      const { count, error: cErr } = await db().from("teams").select("id", { count: "exact", head: true }).eq("member_id", me.id);
      if (cErr) throw cErr;
      if ((count ?? 0) >= TEAM_LIMITS.teams) return fail(`Ya tienes ${TEAM_LIMITS.teams} equipos. Borra alguno para copiar este.`);
      const { data: row, error: e2 } = await db().from("teams").insert({ member_id: me.id, name: `${s.name} (copia)`.slice(0, TEAM_LIMITS.name), format: s.format, data: s.data, updated_at: new Date().toISOString() }).select("id").single();
      if (e2) throw e2;
      return ok({ id: row.id });
    }

    return fail("Acción desconocida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "teams-shared");
  }
}
