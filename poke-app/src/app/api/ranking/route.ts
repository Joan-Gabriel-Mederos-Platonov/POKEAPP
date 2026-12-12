// Poke KBT · src/app/api/ranking/route.ts
// Clasificación de combates entre miembros y estadísticas de cada uno (victorias, derrotas, racha, Pokémon más usados).
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest } from "@/lib/auth";
import { ok, fail, serverError } from "@/lib/api";
import { getAllStats, rankMembers } from "@/lib/stats";
import { pvpFormatName } from "@/lib/pvp";
import { INDEX } from "@/lib/pokedex-server";

const BY_SLUG = new Map(INDEX.map((p) => [p.slug, p.id]));
/** Nombre de Showdown («Mr. Mime», «Charizard-Mega-X») → número para el dibujo. */
const spriteOf = (species: string) => BY_SLUG.get(species.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")) ?? null;

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para ver el ranking.", 401);
    const { stats, rows } = await getAllStats();
    const ranked = rankMembers(stats.values());
    const recent = [...rows].sort((a, b) => b.finished_at.localeCompare(a.finished_at)).slice(0, 10);
    const ids = [...new Set([...ranked.map((s) => s.id), ...recent.flatMap((r) => [r.p1_id, r.p2_id])])];
    const { data, error } = ids.length
      ? await db().from("members").select("id, display_name, avatar_pokemon, favorite_pokemon, avatar_v").in("id", ids)
      : { data: [], error: null };
    if (error) throw error;
    const people = new Map((data ?? []).map((m) => [m.id as string, m]));
    const who = (id: string) => (people.get(id)?.display_name as string | undefined) ?? "?";
    return ok({
      me: me.id,
      board: ranked.map((s, i) => ({ ...s, top: s.top.map((t) => ({ ...t, id: spriteOf(t.species) })), pos: i + 1, name: who(s.id), profile: people.get(s.id) ?? null })),
      recent: recent.map((r) => ({ id: r.battle_id, format: pvpFormatName(r.format), p1: who(r.p1_id), p2: who(r.p2_id), winner: r.winner_id ? who(r.winner_id) : null, turns: r.turns, at: r.finished_at, tournament: !!r.tournament_id })),
    });
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail("Falta ejecutar el SQL del ranking y los torneos (poke-app/supabase/migrations/0012_ranking_torneos.sql) en Supabase > SQL Editor.", 500);
    return serverError(e, "ranking");
  }
}
