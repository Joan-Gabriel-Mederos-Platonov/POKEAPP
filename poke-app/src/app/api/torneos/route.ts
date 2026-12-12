// Poke KBT · src/app/api/torneos/route.ts
// Torneos entre miembros: crear, inscribirse, empezar (se hace el cuadro) y ver el cuadro con sus combates.
// Los combates del cuadro se crean y se aceptan con /api/battles (match_id).
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { PVP_FORMATS } from "@/lib/pvp";
import { MAX_PLAYERS, MIN_PLAYERS, TOURNAMENT_NAME_MAX, startTournament, type MatchRow, type TournamentRow } from "@/lib/tournaments";
import { sendDiscord } from "@/lib/alerts";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MISSING = "Falta ejecutar el SQL del ranking y los torneos (poke-app/supabase/migrations/0012_ranking_torneos.sql) en Supabase > SQL Editor.";
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

async function names(ids: (string | null)[]) {
  const uniq = [...new Set(ids.filter((x): x is string => !!x))];
  if (!uniq.length) return new Map<string, string>();
  const { data, error } = await db().from("members").select("id, display_name").in("id", uniq);
  if (error) throw error;
  return new Map((data ?? []).map((m) => [m.id as string, m.display_name as string]));
}
async function getTournament(id: unknown) {
  if (!uuid(id)) return null;
  const { data, error } = await db().from("tournaments").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as TournamentRow | null;
}
const players = async (id: string) => {
  const { data, error } = await db().from("tournament_players").select("member_id, joined_at").eq("tournament_id", id).order("joined_at");
  if (error) throw error;
  return (data ?? []).map((p) => p.member_id as string);
};

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para ver los torneos.", 401);
    const body = await readJson(req);
    const action = body.action;

    if (action === "list") {
      const { data, error } = await db().from("tournaments").select("*").neq("status", "cancelled").order("created_at", { ascending: false }).limit(30);
      if (error) throw error;
      const ts = (data ?? []) as TournamentRow[];
      const { data: pl, error: pErr } = await db().from("tournament_players").select("tournament_id, member_id").in("tournament_id", ts.map((t) => t.id));
      if (pErr) throw pErr;
      const nameMap = await names([...ts.flatMap((t) => [t.creator_id, t.winner_id])]);
      return ok({
        me: me.id,
        tournaments: ts.map((t) => {
          const ids = (pl ?? []).filter((p) => p.tournament_id === t.id).map((p) => p.member_id as string);
          return { id: t.id, name: t.name, format: t.format, status: t.status, max_players: t.max_players, created_at: t.created_at, count: ids.length, joined: ids.includes(me.id),
            creator: nameMap.get(t.creator_id ?? "") ?? "?", winner: t.winner_id ? nameMap.get(t.winner_id) ?? "?" : null, mine: t.creator_id === me.id };
        }),
      });
    }

    if (action === "create") {
      const name = String(body.name ?? "").trim().replace(/\s+/g, " ");
      if (name.length < 3 || name.length > TOURNAMENT_NAME_MAX) return fail(`El nombre debe tener entre 3 y ${TOURNAMENT_NAME_MAX} letras.`);
      const format = String(body.format ?? "");
      if (!PVP_FORMATS.some((f) => f.id === format)) return fail("Formato desconocido.");
      const max = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, Math.round(Number(body.max_players) || 8)));
      const { count, error: cErr } = await db().from("tournaments").select("id", { count: "exact", head: true }).eq("creator_id", me.id).in("status", ["open", "active"]);
      if (cErr) throw cErr;
      if ((count ?? 0) >= 2) return fail("Ya tienes 2 torneos sin terminar. Termina o cancela alguno.");
      const { data, error } = await db().from("tournaments").insert({ name, format, max_players: max, creator_id: me.id }).select("id").single();
      if (error) throw error;
      await db().from("tournament_players").insert({ tournament_id: data.id, member_id: me.id });
      sendDiscord(`🏆 **${me.display_name}** abre el torneo **«${name}»** (hasta ${max} jugadores). ¡Apúntate en Poke KBT > Torneos!`).catch(() => {});
      return ok({ id: data.id });
    }

    const t = await getTournament(body.id);
    if (!t) return fail("Ese torneo no existe.", 404);

    if (action === "join") {
      if (t.status !== "open") return fail("Las inscripciones de este torneo están cerradas.");
      const ids = await players(t.id);
      if (ids.includes(me.id)) return ok();
      if (ids.length >= t.max_players) return fail("El torneo está lleno.");
      const { error } = await db().from("tournament_players").insert({ tournament_id: t.id, member_id: me.id });
      if (error && error.code !== "23505") throw error;
      return ok();
    }

    if (action === "leave") {
      if (t.status !== "open") return fail("El torneo ya ha empezado: no puedes salirte.");
      if (t.creator_id === me.id) return fail("Eres quien creó el torneo: cancélalo si ya no quieres jugarlo.");
      await db().from("tournament_players").delete().eq("tournament_id", t.id).eq("member_id", me.id);
      return ok();
    }

    if (action === "start") {
      if (t.creator_id !== me.id) return fail("Solo quien creó el torneo puede empezarlo.");
      if (t.status !== "open") return fail("Este torneo ya ha empezado.");
      const ids = await players(t.id);
      if (ids.length < MIN_PLAYERS) return fail(`Hacen falta al menos ${MIN_PLAYERS} jugadores.`);
      // Se pasa a "active" primero para que dos pulsaciones seguidas no creen dos cuadros
      const { data: lock } = await db().from("tournaments").update({ status: "active" }).eq("id", t.id).eq("status", "open").select("id");
      if (!lock?.length) return fail("Este torneo ya ha empezado.");
      try { await startTournament(t, ids); } catch (e) {
        // Si algo falla a medias, se deshace para poder volver a intentarlo
        await db().from("tournament_matches").delete().eq("tournament_id", t.id);
        await db().from("tournaments").update({ status: "open", rounds: 0 }).eq("id", t.id);
        throw e;
      }
      return ok();
    }

    if (action === "cancel") {
      if (t.creator_id !== me.id) return fail("Solo quien creó el torneo puede cancelarlo.");
      if (t.status === "finished" || t.status === "cancelled") return fail("Este torneo ya ha terminado.");
      await db().from("tournaments").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("id", t.id);
      return ok();
    }

    if (action === "state") {
      const ids = await players(t.id);
      const { data: ms, error } = await db().from("tournament_matches").select("*").eq("tournament_id", t.id).order("round").order("slot");
      if (error) throw error;
      let matches = (ms ?? []) as MatchRow[];
      // Combates enlazados: si un reto se quedó sin aceptar (se cancela solo a los 2 días), el emparejamiento se libera.
      const bIds = matches.filter((m) => m.battle_id && m.status !== "done").map((m) => m.battle_id as string);
      const bMap = new Map<string, { status: string; p1_id: string }>();
      if (bIds.length) {
        const { data: bs } = await db().from("battles").select("id, status, p1_id").in("id", bIds);
        for (const b of bs ?? []) bMap.set(b.id as string, { status: b.status as string, p1_id: b.p1_id as string });
        for (const m of matches) {
          const b = m.battle_id ? bMap.get(m.battle_id) : null;
          if (m.battle_id && m.status !== "done" && (!b || b.status === "cancelled")) {
            await db().from("tournament_matches").update({ battle_id: null }).eq("id", m.id);
            m.battle_id = null;
          }
        }
      }
      const nameMap = await names([...ids, t.winner_id, ...matches.flatMap((m) => [m.p1_id, m.p2_id])]);
      const n = (id: string | null) => (id ? { id, name: nameMap.get(id) ?? "?" } : null);
      matches = matches.map((m) => ({ ...m }));
      return ok({
        me: me.id,
        tournament: { id: t.id, name: t.name, format: t.format, status: t.status, rounds: t.rounds, max_players: t.max_players, mine: t.creator_id === me.id, winner: n(t.winner_id), min_players: MIN_PLAYERS },
        players: ids.map((id) => n(id)),
        matches: matches.map((m) => {
          const b = m.battle_id ? bMap.get(m.battle_id) : null;
          return { id: m.id, round: m.round, slot: m.slot, p1: n(m.p1_id), p2: n(m.p2_id), winner: m.winner_id, status: m.status, bye: m.bye,
            battle: m.battle_id ? { id: m.battle_id, status: b?.status ?? "finished", creator: b?.p1_id ?? null } : null };
        }),
      });
    }

    return fail("Acción desconocida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "torneos");
  }
}
