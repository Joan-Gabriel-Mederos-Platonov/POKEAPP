// Poke KBT · src/app/api/battles/route.ts
// Combates entre miembros: retos, aceptar, jugar, rendirse y reclamar la victoria si el rival no juega.
// El motor de Showdown corre aquí, en el servidor, volviendo a simular el combate a partir de la lista de jugadas.
import { randomInt } from "node:crypto";
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { splitFormat, teamGenProblems } from "@/lib/gens";
import { CLAIM_AFTER_MS, PVP_FORMATS, validChoice, isDoublesFormat, type BattleSummary, type BattleView, type LiveBattle, type SpectatorView } from "@/lib/pvp";
import { publicLog } from "@/lib/battle/spectate";
import { importTeam, teamProblems } from "@/lib/teams";
import { INDEX } from "@/lib/pokedex-server";
import { canJoinMatch, linkBattle, matchForCreate, onBattleFinished, unlinkBattle } from "@/lib/tournaments";
import { chooseSim, forfeitSim, replaySim, startSim, validateTeam, type SideId, type SimOut } from "@/lib/battle/server-sim";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MISSING = "Falta ejecutar el SQL de los combates (poke-app/supabase/migrations/0008_combates.sql) en Supabase > SQL Editor.";
const NOT_FOUND = "Ese combate no existe.";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
const DAY = 86_400_000;
const NAME = new Map(INDEX.map((p) => [p.id, p.name]));

type Row = {
  id: string; code: string; format: string; status: string; p1_id: string; p2_id: string | null; p1_team: string; p2_team: string;
  input_log: string; log_p1: string; log_p2: string; req_p1: string | null; req_p2: string | null; winner_id: string | null;
  turn: number; seq: number; match_id: string | null; created_at: string; updated_at: string;
};

async function names(ids: string[]) {
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!uniq.length) return new Map<string, string>();
  const { data, error } = await db().from("members").select("id, display_name").in("id", uniq);
  if (error) throw error;
  return new Map((data ?? []).map((m) => [m.id as string, m.display_name as string]));
}
async function getRow(id: unknown, code?: unknown): Promise<Row | null> {
  let q = db().from("battles").select("*");
  if (uuid(id)) q = q.eq("id", id);
  else if (typeof code === "string" && /^[A-Za-z0-9]{6}$/.test(code.trim())) q = q.eq("code", code.trim().toUpperCase());
  else return null;
  const { data, error } = await q.maybeSingle();
  if (error) throw error;
  return data as Row | null;
}
async function teamText(memberId: string, teamId: unknown) {
  if (!uuid(teamId)) return null;
  const { data, error } = await db().from("teams").select("data").eq("id", teamId).eq("member_id", memberId).maybeSingle();
  if (error) throw error;
  return (data?.data as string | undefined) ?? null;
}
/** Comprueba el equipo elegido para el formato. Devuelve [texto, error]. */
async function pickTeam(memberId: string, format: string, teamId: unknown): Promise<[string, string | null]> {
  const { base, gen } = splitFormat(format);
  const f = PVP_FORMATS.find((x) => x.id === base);
  if (!f) return ["", "Formato desconocido."];
  if (!f.team) return ["", null];
  const text = await teamText(memberId, teamId);
  if (!text) return ["", "Elige uno de tus equipos."];
  const basic = teamProblems(importTeam(text).sets, (s) => s.nickname || NAME.get(s.species) || "Un Pokémon");
  if (basic.length) return ["", `Tu equipo aún no está listo: ${basic.slice(0, 3).join(" ")} Complétalo en el teambuilder.`];
  const genBad = teamGenProblems(importTeam(text).sets, gen, (id) => NAME.get(id) || "Un Pokémon");
  if (genBad.length) return ["", `Tu equipo no cumple el límite de generación: ${genBad[0]}`];
  let problems: string[];
  try { problems = validateTeam(format, text); } catch (e) { console.error("validateTeam", e); return ["", "No se pudo comprobar tu equipo. Revísalo en el teambuilder."]; }
  if (problems.length) return ["", `Tu equipo no es legal en este formato: ${problems.slice(0, 3).join(" ")}`];
  return [text, null];
}
/** Limpieza: retos sin aceptar de más de 2 días y combates terminados de más de 30 días. */
// Se hace como mucho una vez cada 10 minutos por servidor (el vestíbulo pide la lista cada 5 s).
let lastCleanup = 0;
async function cleanup() {
  const now = Date.now();
  if (now - lastCleanup < 10 * 60_000) return;
  lastCleanup = now;
  await db().from("battles").update({ status: "cancelled" }).eq("status", "waiting").lt("created_at", new Date(now - 2 * DAY).toISOString());
  await db().from("battles").delete().in("status", ["finished", "cancelled"]).lt("updated_at", new Date(now - 30 * DAY).toISOString());
}

function applySim(row: Row, out: SimOut) {
  const winnerId = out.winner === "p1" ? row.p1_id : out.winner === "p2" ? row.p2_id : null;
  return {
    input_log: out.log, log_p1: out.view.p1, log_p2: out.view.p2, req_p1: out.request.p1, req_p2: out.request.p2, turn: out.turn,
    status: out.winner ? "finished" : "active", winner_id: winnerId, seq: row.seq + 1, updated_at: new Date().toISOString(),
  };
}
/** Guarda solo si nadie ha jugado entre medias (seq). */
async function saveIf(row: Row, patch: Record<string, unknown>) {
  const { data, error } = await db().from("battles").update(patch).eq("id", row.id).eq("seq", row.seq).select("id");
  if (error) throw error;
  return (data ?? []).length > 0;
}

function pendingSides(log: string): SideId[] {
  return log.split("\n").filter((l) => l.startsWith("#pending ")).map((l) => l.slice(9, 11) as SideId);
}
function viewFor(row: Row, meId: string, nameMap: Map<string, string>): BattleView {
  const side: SideId = row.p1_id === meId ? "p1" : "p2";
  const opp: SideId = side === "p1" ? "p2" : "p1";
  const pending = pendingSides(row.input_log);
  const req = side === "p1" ? row.req_p1 : row.req_p2;
  const oppReq = opp === "p1" ? row.req_p1 : row.req_p2;
  const oppMustAct = !!oppReq && !pending.includes(opp) && !JSON.parse(oppReq).wait;
  const iAmDone = !req || pending.includes(side) || !!JSON.parse(req).wait;
  return {
    id: row.id, code: row.code, format: row.format, status: row.status as BattleView["status"], seq: row.seq, turn: row.turn, updated_at: row.updated_at,
    side, me: nameMap.get(meId) ?? "Tú", opponent: nameMap.get((side === "p1" ? row.p2_id : row.p1_id) ?? "") ?? "Rival",
    log: (side === "p1" ? row.log_p1 : row.log_p2).split("\n").filter((l) => !l.startsWith("|request|") && !l.startsWith("|t:|")).join("\n"),
    request: row.status === "active" ? req : null, chosen: pending.includes(side),
    winner: row.status !== "finished" ? null : !row.winner_id ? "tie" : row.winner_id === meId ? "me" : "opponent",
    canClaim: row.status === "active" && oppMustAct && iAmDone && Date.now() - new Date(row.updated_at).getTime() > CLAIM_AFTER_MS,
  };
}

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para combatir.", 401);
    const body = await readJson(req);
    const action = body.action;

    if (action === "list") {
      await cleanup();
      const cols = "id,code,format,status,p1_id,p2_id,winner_id,turn,created_at,updated_at";
      const [open, mine] = await Promise.all([
        db().from("battles").select(cols).eq("status", "waiting").order("created_at", { ascending: false }).limit(30),
        db().from("battles").select(cols).or(`p1_id.eq.${me.id},p2_id.eq.${me.id}`).in("status", ["active", "finished"]).order("updated_at", { ascending: false }).limit(20),
      ]);
      if (open.error) throw open.error;
      if (mine.error) throw mine.error;
      // Combates en curso de otros miembros (para verlos como espectador): solo los que se han movido en las últimas 12 h
      const live = await db().from("battles").select(cols).eq("status", "active").gt("updated_at", new Date(Date.now() - 12 * 3600_000).toISOString()).order("updated_at", { ascending: false }).limit(20);
      if (live.error) throw live.error;
      const rows = [...(open.data ?? []), ...(mine.data ?? []), ...(live.data ?? [])] as Row[];
      const nameMap = await names(rows.flatMap((r) => [r.p1_id, r.p2_id ?? ""]));
      const sum = (r: Row): BattleSummary => ({
        id: r.id, code: r.code, format: r.format, status: r.status as BattleSummary["status"], turn: r.turn, updated_at: r.updated_at, created_at: r.created_at,
        p1: { id: r.p1_id, name: nameMap.get(r.p1_id) ?? "?" }, p2: r.p2_id ? { id: r.p2_id, name: nameMap.get(r.p2_id) ?? "?" } : null,
        winner_id: r.winner_id, mine: r.p1_id === me.id || r.p2_id === me.id,
      });
      const liveList: LiveBattle[] = (live.data as Row[]).filter((r) => r.p2_id).map((r) => ({
        id: r.id, format: r.format, turn: r.turn, updated_at: r.updated_at, p1: { id: r.p1_id, name: nameMap.get(r.p1_id) ?? "?" }, p2: { id: r.p2_id!, name: nameMap.get(r.p2_id!) ?? "?" },
        mine: r.p1_id === me.id || r.p2_id === me.id,
      }));
      return ok({ open: (open.data as Row[]).map(sum), mine: (mine.data as Row[]).map(sum), live: liveList, me: me.id });
    }

    if (action === "create") {
      let format = String(body.format ?? "");
      const matchId = uuid(body.match_id) ? body.match_id : null;
      if (matchId) { // combate de un torneo: el formato lo manda el torneo
        const [f, mErr] = await matchForCreate(matchId, me.id);
        if (mErr) return fail(mErr);
        format = f;
      }
      const [team, err] = await pickTeam(me.id, format, body.team_id);
      if (err) return fail(err);
      const { count, error: cErr } = await db().from("battles").select("id", { count: "exact", head: true }).eq("p1_id", me.id).eq("status", "waiting");
      if (cErr) throw cErr;
      if ((count ?? 0) >= 3) return fail("Ya tienes 3 retos esperando. Cancela alguno.");
      for (let i = 0; i < 5; i++) {
        const { data, error } = await db().from("battles").insert({ code: newCode(), format, p1_id: me.id, p1_team: team, ...(matchId ? { match_id: matchId } : {}) }).select("id, code").single();
        if (!error) {
          if (matchId && !(await linkBattle(matchId, data.id))) {
            await db().from("battles").update({ status: "cancelled" }).eq("id", data.id);
            return fail("Ese emparejamiento ya tiene un combate.");
          }
          return ok({ id: data.id, code: data.code });
        }
        if (error.code !== "23505") throw error;
      }
      return fail("Error del servidor.", 500);
    }

    if (action === "cancel") {
      const row = await getRow(body.id);
      if (!row || row.p1_id !== me.id) return fail(NOT_FOUND);
      if (row.status !== "waiting") return fail("Ese reto ya ha empezado.");
      await db().from("battles").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "waiting");
      if (row.match_id) await unlinkBattle(row.match_id, row.id);
      return ok();
    }

    if (action === "join") {
      const row = await getRow(body.id, body.code);
      if (!row || row.status === "cancelled") return fail(body.code ? "No hay ningún reto con ese código." : NOT_FOUND);
      if (row.p1_id === me.id) return fail("No puedes aceptar tu propio reto.");
      if (row.status !== "waiting") return row.p2_id === me.id ? ok({ id: row.id }) : fail("Otro miembro ya ha aceptado este reto.");
      if (row.match_id && !(await canJoinMatch(row.match_id, me.id))) return fail("Este combate es de un torneo y solo puede aceptarlo el rival del cuadro.");
      const [team, err] = await pickTeam(me.id, row.format, body.team_id);
      if (err) return fail(err);
      const nameMap = await names([row.p1_id, me.id]);
      const out = await startSim(row.format, { name: nameMap.get(row.p1_id) ?? "Jugador 1", team: row.p1_team }, { name: nameMap.get(me.id) ?? "Jugador 2", team });
      const { data, error } = await db().from("battles").update({ ...applySim(row, out), p2_id: me.id, p2_team: team }).eq("id", row.id).eq("status", "waiting").select("id");
      if (error) throw error;
      if (!data?.length) return fail("Otro miembro ya ha aceptado este reto.");
      return ok({ id: row.id });
    }

    // Modo espectador: cualquier miembro puede ver el registro público de un combate en curso o terminado (solo lectura)
    if (action === "watch") {
      const row = await getRow(body.id);
      if (!row || !row.p2_id || (row.status !== "active" && row.status !== "finished")) return fail(NOT_FOUND, 404);
      if (typeof body.seq === "number" && body.seq === row.seq) return ok({ same: true });
      const nameMap = await names([row.p1_id, row.p2_id]);
      const view: SpectatorView = {
        id: row.id, code: row.code, format: row.format, status: row.status as SpectatorView["status"], seq: row.seq, turn: row.turn, updated_at: row.updated_at,
        p1: nameMap.get(row.p1_id) ?? "Jugador 1", p2: nameMap.get(row.p2_id) ?? "Jugador 2", log: publicLog(row.log_p1),
        winner: row.status !== "finished" ? null : !row.winner_id ? "tie" : row.winner_id === row.p1_id ? "p1" : "p2", mine: row.p1_id === me.id || row.p2_id === me.id,
      };
      return ok({ battle: view });
    }

    if (action === "state") {
      const row = await getRow(body.id);
      if (!row || (row.p1_id !== me.id && row.p2_id !== me.id)) return fail(NOT_FOUND, 404);
      if (typeof body.seq === "number" && body.seq === row.seq && row.status !== "active") return ok({ same: true });
      const nameMap = await names([row.p1_id, row.p2_id ?? ""]);
      const view = viewFor(row, me.id, nameMap);
      if (typeof body.seq === "number" && body.seq === row.seq && !view.canClaim) return ok({ same: true });
      return ok({ battle: view });
    }

    // Deshacer: quita mi elección pendiente (si el rival aún no ha jugado) para poder elegir otra
    if (action === "undo") {
      for (let attempt = 0; attempt < 4; attempt++) {
        const row = await getRow(body.id);
        if (!row || (row.p1_id !== me.id && row.p2_id !== me.id)) return fail(NOT_FOUND);
        if (row.status !== "active") return fail("El combate ya ha terminado.");
        const side: SideId = row.p1_id === me.id ? "p1" : "p2";
        if (!pendingSides(row.input_log).includes(side)) return fail("No hay ninguna elección tuya que deshacer.");
        const out = await replaySim(row.input_log.split("\n").filter((l) => !l.startsWith(`#pending ${side} `)).join("\n"));
        if (await saveIf(row, applySim(row, out))) return ok({ seq: row.seq + 1 });
      }
      return fail("El combate está muy ocupado, inténtalo otra vez.");
    }

    if (action === "choose" || action === "forfeit" || action === "claim") {
      const choice = String(body.choice ?? "");
      if (action === "choose" && !validChoice(choice)) return fail("Esa jugada no vale.");
      for (let attempt = 0; attempt < 4; attempt++) {
        const row = await getRow(body.id);
        if (!row || (row.p1_id !== me.id && row.p2_id !== me.id)) return fail(NOT_FOUND);
        if (row.status !== "active") return fail("El combate ya ha terminado.");
        const side: SideId = row.p1_id === me.id ? "p1" : "p2";
        if (action === "choose" && !validChoice(choice, isDoublesFormat(row.format))) return fail("Esa jugada no vale en dobles: elige el movimiento y el objetivo de cada Pokémon.");
        let out: SimOut;
        if (action === "forfeit") out = await forfeitSim(row.input_log, side);
        else if (action === "claim") {
          const nameMap = await names([row.p1_id, row.p2_id ?? ""]);
          if (!viewFor(row, me.id, nameMap).canClaim) return fail("Aún no puedes reclamar la victoria: dale unos minutos a tu rival.");
          out = await forfeitSim(row.input_log, side === "p1" ? "p2" : "p1");
        } else {
          out = await chooseSim(row.input_log, side, choice);
          if (out.error) return fail(`No se puede: ${out.error.replace(/^\[[^\]]+\]\s*/, "")}`);
        }
        if (await saveIf(row, applySim(row, out))) {
          // Ranking y torneos: si el combate ha terminado, se guarda el resumen. Un fallo aquí no debe romper el combate.
          if (out.winner) await onBattleFinished(row, out).catch((e) => console.error("onBattleFinished", e));
          return ok({ seq: row.seq + 1 });
        }
      }
      return fail("El combate está muy ocupado, inténtalo otra vez.");
    }

    return fail("Acción desconocida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "battles");
  }
}
