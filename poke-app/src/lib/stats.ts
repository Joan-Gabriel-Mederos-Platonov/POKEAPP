// Poke KBT · src/lib/stats.ts
// Estadísticas de combates entre miembros. Se calculan a partir de battle_results (un resumen por combate
// terminado que se queda aunque la tabla battles se limpie). Pensado para reutilizarlo: el ranking, el perfil y los logros.
import "server-only";
import { cached } from "./ttl-cache";
import { db, fetchAll } from "./supabase";

export type ResultRow = {
  battle_id: string; format: string; p1_id: string; p2_id: string; winner_id: string | null;
  p1_species: string; p2_species: string; turns: number; tournament_id: string | null; finished_at: string;
};
export type MemberStats = {
  id: string;
  games: number; wins: number; losses: number; ties: number;
  rate: number;              // victorias / partidas (0 a 1)
  streak: number;            // victorias seguidas ahora mismo
  bestStreak: number;        // mejor racha de victorias
  top: { species: string; count: number }[];   // Pokémon más usados (hasta 5)
  tournamentsWon: number;
  lastPlayed: string | null;
};

/** Pokémon que ha sacado cada bando, leídos del registro de un combate (líneas |switch| y |drag|). */
export function speciesFromLog(log: string): { p1: string[]; p2: string[] } {
  const sets: Record<"p1" | "p2", Set<string>> = { p1: new Set(), p2: new Set() };
  for (const line of log.split("\n")) {
    const m = /^\|(?:switch|drag)\|(p[12])[a-c]?: [^|]*\|([^,|]+)/.exec(line);
    if (m) sets[m[1] as "p1" | "p2"].add(m[2].trim());
  }
  return { p1: [...sets.p1], p2: [...sets.p2] };
}

export function computeStats(rows: ResultRow[], tournamentWins: Map<string, number> = new Map()): Map<string, MemberStats> {
  const out = new Map<string, MemberStats>();
  const used = new Map<string, Map<string, number>>();
  const get = (id: string) => {
    let s = out.get(id);
    if (!s) { s = { id, games: 0, wins: 0, losses: 0, ties: 0, rate: 0, streak: 0, bestStreak: 0, top: [], tournamentsWon: tournamentWins.get(id) ?? 0, lastPlayed: null }; out.set(id, s); }
    return s;
  };
  const sorted = [...rows].sort((a, b) => a.finished_at.localeCompare(b.finished_at));
  for (const r of sorted) {
    for (const [id, species] of [[r.p1_id, r.p1_species], [r.p2_id, r.p2_species]] as const) {
      const s = get(id);
      s.games++; s.lastPlayed = r.finished_at;
      if (!r.winner_id) { s.ties++; }  // un empate ni suma ni corta la racha
      else if (r.winner_id === id) { s.wins++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); }
      else { s.losses++; s.streak = 0; }
      const u = used.get(id) ?? new Map<string, number>();
      for (const sp of species.split(",").filter(Boolean)) u.set(sp, (u.get(sp) ?? 0) + 1);
      used.set(id, u);
    }
  }
  for (const [id, n] of tournamentWins) get(id).tournamentsWon = n;
  for (const s of out.values()) {
    s.rate = s.games ? s.wins / s.games : 0;
    s.top = [...(used.get(s.id) ?? [])].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([species, count]) => ({ species, count }));
  }
  return out;
}

async function tournamentWins(): Promise<Map<string, number>> {
  const { data, error } = await db().from("tournaments").select("winner_id").eq("status", "finished").not("winner_id", "is", null);
  const m = new Map<string, number>();
  if (error) return m; // si aún no hay torneos, no pasa nada
  for (const t of data ?? []) m.set(t.winner_id as string, (m.get(t.winner_id as string) ?? 0) + 1);
  return m;
}

/** Estadísticas de todos los miembros que han combatido. */
export async function getAllStats(): Promise<{ stats: Map<string, MemberStats>; rows: ResultRow[] }> {
  // Caché de 20 s: es la consulta más pesada (todos los combates) y la piden todos los que abren el ranking
  return cached("all-stats", 20_000, async () => {
    const rows = await fetchAll<ResultRow>("battle_results", "*", "finished_at");
    return { stats: computeStats(rows, await tournamentWins()), rows };
  });
}

const EMPTY = (id: string): MemberStats => ({ id, games: 0, wins: 0, losses: 0, ties: 0, rate: 0, streak: 0, bestStreak: 0, top: [], tournamentsWon: 0, lastPlayed: null });

/** Estadísticas de un miembro (lo que usarán los logros del perfil). Si no ha combatido, todo a cero. */
export async function getMemberStats(memberId: string): Promise<MemberStats> {
  const { data, error } = await db().from("battle_results").select("*").or(`p1_id.eq.${memberId},p2_id.eq.${memberId}`).order("finished_at");
  if (error) throw error;
  const wins = await tournamentWins();
  return computeStats((data ?? []) as ResultRow[], wins).get(memberId) ?? { ...EMPTY(memberId), tournamentsWon: wins.get(memberId) ?? 0 };
}

/** Clasificación: más victorias primero; a igualdad, mejor porcentaje y menos derrotas. */
export function rankMembers(stats: Iterable<MemberStats>): MemberStats[] {
  return [...stats].sort((a, b) => b.wins - a.wins || b.rate - a.rate || a.losses - b.losses || b.bestStreak - a.bestStreak);
}

/** Guarda el resumen de un combate terminado. Se puede llamar dos veces: no duplica. */
export async function recordResult(r: Omit<ResultRow, "finished_at">) {
  const { error } = await db().from("battle_results").upsert({ ...r, finished_at: new Date().toISOString() }, { onConflict: "battle_id", ignoreDuplicates: true });
  if (error) throw error;
}
