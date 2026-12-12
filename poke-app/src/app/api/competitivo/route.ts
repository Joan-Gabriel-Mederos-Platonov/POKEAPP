// Poke KBT · src/app/api/competitivo/route.ts
// Tier y sets de ejemplo de un Pokémon, para el explorador de /competitivo.
import { memberFromRequest } from "@/lib/auth";
import { ok, fail } from "@/lib/api";
import { getSets, getTier } from "@/lib/competitive-server";
import { getMove } from "@/lib/moves-server";
import { ROLE_NAME } from "@/lib/competitive";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await memberFromRequest(req))) return fail("Inicia sesión.", 401);
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id < 1) return fail("Pokémon no válido.", 400);
  const data = getSets(id);
  return ok({
    tier: getTier(id),
    level: data?.level ?? null,
    sets: (data?.sets ?? []).map((s) => ({
      role: ROLE_NAME[s.role] ?? s.role,
      moves: s.moves.map((m) => { const mv = typeof m === "number" ? getMove(m) : null; return mv ? { id: mv.id, name: mv.name, type: mv.type } : { id: 0, name: String(m), type: "normal" }; }),
      abilities: s.abilities, tera: s.tera,
    })),
  });
}
