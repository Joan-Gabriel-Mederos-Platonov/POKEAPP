// Poke KBT · src/lib/progress-server.ts
// Reúne los datos de un miembro (Pokédex, Nuzlocke, juegos, equipos) para calcular sus logros.
import "server-only";
import { db, isMissingTable } from "./supabase";
import { MAX_DEX, parseList } from "./dex";
import { GENS, genOfDex } from "./gens";
import type { MemberStats } from "./achievements";

/** Si la tabla aún no existe (falta el SQL), devuelve una lista vacía en vez de romper. */
async function rows<T>(q: PromiseLike<{ data: unknown; error: { code?: string } | null }>): Promise<T[]> {
  const { data, error } = await q;
  if (error) { if (isMissingTable(error)) return []; throw error; }
  return (data ?? []) as T[];
}

export async function loadDex(memberId: string) {
  const [r] = await rows<{ seen: string; caught: string }>(db().from("dex_progress").select("seen, caught").eq("member_id", memberId).limit(1));
  const caught = parseList(r?.caught);
  const seen = [...new Set([...parseList(r?.seen), ...caught])].sort((a, b) => a - b);
  return { seen, caught };
}

export async function memberStats(memberId: string): Promise<MemberStats> {
  const [dex, players, mons, trivia, guess, teams] = await Promise.all([
    loadDex(memberId),
    rows<{ room_id: string; status: string; badges: number }>(db().from("nuz_players").select("room_id, status, badges").eq("member_id", memberId)),
    rows<{ room_id: string; place: string }>(db().from("nuz_mons").select("room_id, place").eq("member_id", memberId)),
    rows<{ score: number }>(db().from("trivia_answers").select("score").eq("member_id", memberId)),
    rows<{ found: string }>(db().from("guess_progress").select("found").eq("member_id", memberId).limit(1)),
    rows<{ id: string }>(db().from("teams").select("id").eq("member_id", memberId)),
  ]);

  const deadIn = new Map<string, number>();
  for (const m of mons) if (m.place === "dead") deadIn.set(m.room_id, (deadIn.get(m.room_id) ?? 0) + 1);
  const won = players.filter((p) => p.status === "won");

  const caught = new Set(dex.caught);
  const genDone = GENS.filter((g) => {
    const nums = Array.from({ length: MAX_DEX }, (_, i) => i + 1).filter((n) => genOfDex(n) === g);
    return nums.every((n) => caught.has(n));
  }).length;

  return {
    seen: dex.seen.length, caught: dex.caught.length, genDone,
    nuz: {
      mons: mons.length, deaths: mons.filter((m) => m.place === "dead").length, wins: won.length,
      cleanWins: won.filter((p) => !deadIn.get(p.room_id)).length,
      maxBadges: players.reduce((n, p) => Math.max(n, p.badges), 0), rooms: players.length,
    },
    games: {
      triviaWeeks: trivia.length, perfectTrivia: trivia.filter((t) => t.score >= 5).length,
      silhouettes: parseList(guess[0]?.found).length,
    },
    teams: teams.length,
    // battle: pendiente de src/lib/stats.ts (otro hilo). Mientras no exista, los logros de combate salen como "próximamente".
  };
}
