// Poke KBT · src/app/api/teams/route.ts
// Equipos del teambuilder: listar, guardar y borrar los equipos propios. Y la lista de movimientos de un Pokémon.
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { FORMATS, SD, TEAM_LIMITS, importTeam, toId } from "@/lib/teams";
import { getLearnset, getMove } from "@/lib/moves-server";

export const dynamic = "force-dynamic";

const MISSING = "Falta ejecutar el SQL de los equipos (poke-app/supabase/migrations/0007_equipos.sql) en Supabase > SQL Editor.";
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Movimientos que aprende un Pokémon (ids de Showdown), para las sugerencias del teambuilder. */
function movepool(id: number): string[] {
  const ls = getLearnset(id);
  if (!ls) return [];
  const ids = new Set<number>([...ls.lv.map(([, m]) => m), ...ls.tm.map(([, m]) => m), ...ls.egg, ...ls.tutor]);
  const out: string[] = [];
  for (const m of ids) {
    const mv = getMove(m);
    if (!mv) continue;
    const sd = toId(mv.nameEn ?? mv.slug);
    if (SD.moves[sd]) out.push(sd);
  }
  return out;
}

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para usar el teambuilder.", 401);
    const body = await readJson(req);
    const action = body.action;

    if (action === "movepool") {
      const id = Number(body.species);
      return ok({ moves: Number.isInteger(id) ? movepool(id) : [] });
    }

    if (action === "list") {
      const { data, error } = await db().from("teams").select("id,name,format,data,updated_at").eq("member_id", me.id).order("updated_at", { ascending: false });
      if (error) throw error;
      return ok({ teams: data ?? [] });
    }

    if (action === "save") {
      const name = line(body.name, TEAM_LIMITS.name) || "Equipo sin nombre";
      const format = FORMATS.some((f) => f.id === body.format) ? String(body.format) : "gen9ou";
      const data = typeof body.data === "string" ? body.data.replace(/\r/g, "").slice(0, TEAM_LIMITS.data + 1) : "";
      if (data.length > TEAM_LIMITS.data) return fail("El equipo es demasiado largo.");
      if (data.trim() && importTeam(data).sets.length === 0) return fail("No se ha podido leer el equipo.");
      const now = new Date().toISOString();
      if (body.id !== undefined && body.id !== null && body.id !== "") {
        if (!uuid(body.id)) return fail("Ese equipo no existe.");
        const { data: rows, error } = await db().from("teams").update({ name, format, data, updated_at: now }).eq("id", body.id).eq("member_id", me.id).select("id");
        if (error) throw error;
        if (!rows?.length) return fail("Ese equipo no existe.");
        return ok({ id: body.id });
      }
      const { count, error: cErr } = await db().from("teams").select("id", { count: "exact", head: true }).eq("member_id", me.id);
      if (cErr) throw cErr;
      if ((count ?? 0) >= TEAM_LIMITS.teams) return fail(`Puedes guardar como mucho ${TEAM_LIMITS.teams} equipos. Borra alguno.`);
      const { data: row, error } = await db().from("teams").insert({ member_id: me.id, name, format, data, updated_at: now }).select("id").single();
      if (error) throw error;
      return ok({ id: row.id });
    }

    if (action === "delete") {
      if (!uuid(body.id)) return fail("Ese equipo no existe.");
      const { error } = await db().from("teams").delete().eq("id", body.id).eq("member_id", me.id);
      if (error) throw error;
      return ok();
    }

    return fail("Acción desconocida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "teams");
  }
}
