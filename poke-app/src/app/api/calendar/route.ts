// Poke KBT · src/app/api/calendar/route.ts
// Calendario del grupo: listar, crear, editar y borrar eventos (editar/borrar: su creador o el administrador) y apuntarse.
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest, isAdmin } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { EVENT_KINDS, EVENT_LIMITS, canaryToDate, type EventRow } from "@/lib/events";

export const dynamic = "force-dynamic";

const MISSING = "Falta ejecutar el SQL de la comunidad (poke-app/supabase/migrations/0010_comunidad.sql) en Supabase > SQL Editor.";
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const text = (v: unknown, max: number, multiline = false) =>
  typeof v === "string" ? (multiline ? v.replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim() : v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim()).slice(0, max) : "";

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para ver el calendario.", 401);
    const admin = isAdmin(req);
    const body = await readJson(req);
    const action = body.action;

    if (action === "list") {
      // Desde hace 2 días (para ver lo reciente) en adelante.
      const since = new Date(Date.now() - 2 * 86400_000).toISOString();
      const { data: evs, error } = await db().from("events").select("id,member_id,kind,title,description,starts_at").gte("starts_at", since).order("starts_at").limit(300);
      if (error) throw error;
      const ids = (evs ?? []).map((e) => e.id as string);
      const [rs, ms] = await Promise.all([
        ids.length ? db().from("event_rsvps").select("event_id,member_id,going").in("event_id", ids) : Promise.resolve({ data: [], error: null }),
        db().from("members").select("id,display_name").in("id", [...new Set((evs ?? []).map((e) => e.member_id as string))].concat(me.id)),
      ]);
      if (rs.error) throw rs.error;
      if (ms.error) throw ms.error;
      const rsvps = (rs.data ?? []) as { event_id: string; member_id: string; going: boolean }[];
      const allIds = [...new Set(rsvps.map((r) => r.member_id))];
      const nm = new Map((ms.data ?? []).map((m) => [m.id as string, m.display_name as string]));
      const missing = allIds.filter((i) => !nm.has(i));
      if (missing.length) {
        const { data, error: e2 } = await db().from("members").select("id,display_name").in("id", missing);
        if (e2) throw e2;
        for (const m of data ?? []) nm.set(m.id as string, m.display_name as string);
      }
      const events: EventRow[] = (evs ?? []).map((e) => {
        const r = rsvps.filter((x) => x.event_id === e.id);
        const mine = r.find((x) => x.member_id === me.id);
        return {
          id: e.id, kind: e.kind, title: e.title, description: e.description, starts_at: e.starts_at,
          creator: nm.get(e.member_id) ?? "Miembro", mine: e.member_id === me.id || admin,
          going: r.filter((x) => x.going).map((x) => nm.get(x.member_id) ?? "Miembro"),
          notGoing: r.filter((x) => !x.going).length, myGoing: mine ? mine.going : null,
        };
      });
      return ok({ events });
    }

    if (action === "save") {
      const title = text(body.title, EVENT_LIMITS.title);
      if (!title) return fail("Ponle un título al evento.");
      const kind = EVENT_KINDS.some((k) => k.id === body.kind) ? String(body.kind) : "quedada";
      const when = canaryToDate(String(body.date ?? ""), String(body.time ?? ""));
      if (!when) return fail("La fecha o la hora no son válidas.");
      if (when.getTime() > Date.now() + 366 * 86400_000) return fail("El evento no puede ser a más de un año vista.");
      const row = { kind, title, description: text(body.description, EVENT_LIMITS.description, true), starts_at: when.toISOString() };
      if (body.id) {
        if (!uuid(body.id)) return fail("Ese evento no existe.");
        const { data: old, error } = await db().from("events").select("member_id,starts_at").eq("id", body.id).maybeSingle();
        if (error) throw error;
        if (!old) return fail("Ese evento no existe.");
        if (old.member_id !== me.id && !admin) return fail("Solo quien lo creó puede editarlo.", 403);
        const moved = old.starts_at !== row.starts_at;
        const { error: e2 } = await db().from("events").update(moved ? { ...row, reminded: false } : row).eq("id", body.id);
        if (e2) throw e2;
        return ok({ id: body.id });
      }
      const { count, error: cErr } = await db().from("events").select("id", { count: "exact", head: true }).eq("member_id", me.id).gte("starts_at", new Date().toISOString());
      if (cErr) throw cErr;
      if ((count ?? 0) >= EVENT_LIMITS.perMember) return fail(`Ya tienes ${EVENT_LIMITS.perMember} eventos pendientes. Borra alguno.`);
      const { data, error } = await db().from("events").insert({ ...row, member_id: me.id }).select("id").single();
      if (error) throw error;
      // Quien lo crea se apunta solo.
      await db().from("event_rsvps").upsert({ event_id: data.id, member_id: me.id, going: true });
      return ok({ id: data.id });
    }

    if (action === "delete") {
      if (!uuid(body.id)) return fail("Ese evento no existe.");
      const { data: old, error } = await db().from("events").select("member_id").eq("id", body.id).maybeSingle();
      if (error) throw error;
      if (!old) return ok();
      if (old.member_id !== me.id && !admin) return fail("Solo quien lo creó puede borrarlo.", 403);
      const { error: e2 } = await db().from("events").delete().eq("id", body.id);
      if (e2) throw e2;
      return ok();
    }

    if (action === "rsvp") {
      if (!uuid(body.id)) return fail("Ese evento no existe.");
      const { data: ev, error } = await db().from("events").select("id").eq("id", body.id).maybeSingle();
      if (error) throw error;
      if (!ev) return fail("Ese evento no existe.");
      if (body.going === null) {
        const { error: e2 } = await db().from("event_rsvps").delete().eq("event_id", body.id).eq("member_id", me.id);
        if (e2) throw e2;
      } else {
        const { error: e2 } = await db().from("event_rsvps").upsert({ event_id: body.id, member_id: me.id, going: body.going === true });
        if (e2) throw e2;
      }
      return ok();
    }

    return fail("Acción desconocida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "calendar");
  }
}
