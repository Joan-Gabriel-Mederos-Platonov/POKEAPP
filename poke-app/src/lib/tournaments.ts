// Poke KBT · src/lib/tournaments.ts
// Torneos de eliminatoria directa entre miembros: crear el cuadro, avanzar a los ganadores y guardar el resultado de cada combate.
// Cada emparejamiento enlaza a un combate normal de /api/battles (columna battles.match_id).
import "server-only";
import { db } from "./supabase";
import { sendDiscord } from "./alerts";
import { recordResult, speciesFromLog } from "./stats";
import { bracketSize, roundName } from "./tournaments-shared";

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 16;
export const TOURNAMENT_NAME_MAX = 40;

export type MatchRow = {
  id: string; tournament_id: string; round: number; slot: number; p1_id: string | null; p2_id: string | null;
  winner_id: string | null; battle_id: string | null; status: "pending" | "ready" | "done"; bye: boolean;
};
export type TournamentRow = {
  id: string; name: string; format: string; status: "open" | "active" | "finished" | "cancelled"; creator_id: string | null;
  max_players: number; rounds: number; winner_id: string | null; created_at: string; updated_at: string;
};

async function nameOf(id: string | null) {
  if (!id) return "?";
  const { data } = await db().from("members").select("display_name").eq("id", id).maybeSingle();
  return (data?.display_name as string | undefined) ?? "?";
}
const tell = (text: string) => { sendDiscord(text).catch(() => {}); };

/** Crea el cuadro con los inscritos (en orden aleatorio) y pasa de ronda a quien tenga la ronda libre. */
export async function startTournament(t: TournamentRow, playerIds: string[]) {
  const players = [...playerIds].sort(() => Math.random() - 0.5);
  const size = bracketSize(players.length);
  const rounds = Math.log2(size);
  const rows: Omit<MatchRow, "id">[] = [];
  for (let r = 1; r <= rounds; r++) {
    for (let s = 0; s < size / 2 ** r; s++) {
      const base = { tournament_id: t.id, round: r, slot: s, winner_id: null, battle_id: null };
      if (r === 1) {
        const a = players[s] ?? null, b = players[size - 1 - s] ?? null;
        rows.push({ ...base, p1_id: a, p2_id: b, status: a && b ? "ready" : "done", bye: !b, ...(!b ? { winner_id: a } : {}) });
      } else rows.push({ ...base, p1_id: null, p2_id: null, status: "pending", bye: false });
    }
  }
  const { data, error } = await db().from("tournament_matches").insert(rows).select("*");
  if (error) throw error;
  await db().from("tournaments").update({ status: "active", rounds, updated_at: new Date().toISOString() }).eq("id", t.id);
  for (const m of (data ?? []) as MatchRow[]) if (m.bye && m.winner_id) await advance(m, m.winner_id, rounds);
  tell(`🏆 **Torneo «${t.name}»** ha empezado con ${players.length} jugadores. ¡Entrad en Poke KBT > Torneos para jugar vuestra ronda 1!`);
}

/** El ganador de un emparejamiento pasa al siguiente (o gana el torneo si era la final). */
async function advance(m: MatchRow, winnerId: string, rounds: number) {
  if (m.round >= rounds) {
    const { data: t } = await db().from("tournaments").update({ status: "finished", winner_id: winnerId, updated_at: new Date().toISOString() }).eq("id", m.tournament_id).select("name").maybeSingle();
    tell(`🏆 **Torneo «${t?.name ?? ""}»** terminado. ¡Campeón: **${await nameOf(winnerId)}**!`);
    return;
  }
  const side = m.slot % 2 === 0 ? "p1_id" : "p2_id";
  const { data: next } = await db().from("tournament_matches").update({ [side]: winnerId }).eq("tournament_id", m.tournament_id).eq("round", m.round + 1).eq("slot", Math.floor(m.slot / 2)).select("*").maybeSingle();
  const n = next as MatchRow | null;
  if (!n) return;
  const { data: again } = await db().from("tournament_matches").select("*").eq("id", n.id).single();
  const a = again as MatchRow;
  if (a.p1_id && a.p2_id && a.status === "pending") {
    await db().from("tournament_matches").update({ status: "ready" }).eq("id", a.id);
    tell(`⚔️ Torneo: ya se puede jugar **${await nameOf(a.p1_id)}** vs **${await nameOf(a.p2_id)}** (${roundName(a.round, rounds)}).`);
  }
}

/** ¿Puede este miembro crear el combate del emparejamiento? Devuelve [formato, error]. */
export async function matchForCreate(matchId: string, memberId: string): Promise<[string, string | null]> {
  const { data: m } = await db().from("tournament_matches").select("*").eq("id", matchId).maybeSingle();
  const match = m as MatchRow | null;
  if (!match || (match.p1_id !== memberId && match.p2_id !== memberId)) return ["", "Ese emparejamiento no es tuyo."];
  if (match.status !== "ready" || match.battle_id) return ["", "Ese emparejamiento ya tiene un combate o no está listo."];
  const { data: t } = await db().from("tournaments").select("format, status").eq("id", match.tournament_id).single();
  if (t?.status !== "active") return ["", "Ese torneo no está en marcha."];
  return [t.format as string, null];
}
export async function linkBattle(matchId: string, battleId: string) {
  const { data } = await db().from("tournament_matches").update({ battle_id: battleId }).eq("id", matchId).is("battle_id", null).select("id");
  return (data ?? []).length > 0;
}
export async function unlinkBattle(matchId: string, battleId: string) {
  await db().from("tournament_matches").update({ battle_id: null }).eq("id", matchId).eq("battle_id", battleId);
}
/** Solo el rival del que creó el combate puede aceptarlo. */
export async function canJoinMatch(matchId: string, memberId: string) {
  const { data } = await db().from("tournament_matches").select("p1_id, p2_id").eq("id", matchId).maybeSingle();
  return !!data && (data.p1_id === memberId || data.p2_id === memberId);
}

type Finished = { id: string; format: string; p1_id: string; p2_id: string | null; match_id: string | null };
/** Se llama cuando un combate acaba: guarda el resumen para el ranking y, si era de un torneo, avanza el cuadro. */
export async function onBattleFinished(row: Finished, out: { winner: "p1" | "p2" | "tie" | null; view: { p1: string }; turn: number }) {
  if (!out.winner || !row.p2_id) return;
  const winnerId = out.winner === "p1" ? row.p1_id : out.winner === "p2" ? row.p2_id : null;
  const sp = speciesFromLog(out.view.p1);
  let tournamentId: string | null = null;
  let match: MatchRow | null = null;
  if (row.match_id) {
    const { data } = await db().from("tournament_matches").select("*").eq("id", row.match_id).maybeSingle();
    match = data as MatchRow | null;
    tournamentId = match?.tournament_id ?? null;
  }
  await recordResult({ battle_id: row.id, format: row.format, p1_id: row.p1_id, p2_id: row.p2_id, winner_id: winnerId, p1_species: sp.p1.join(","), p2_species: sp.p2.join(","), turns: out.turn, tournament_id: tournamentId });
  if (!match || match.status === "done") return;
  if (!winnerId) { await unlinkBattle(match.id, row.id); return; } // empate: hay que repetir el combate
  const { data: done } = await db().from("tournament_matches").update({ status: "done", winner_id: winnerId }).eq("id", match.id).neq("status", "done").select("id");
  if (!done?.length) return;
  const { data: t } = await db().from("tournaments").select("rounds").eq("id", match.tournament_id).single();
  await advance(match, winnerId, (t?.rounds as number) ?? match.round);
}
