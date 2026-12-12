// Poke KBT · src/app/api/dex/route.ts
// Pokédex personal (vistos y capturados) y logros del miembro.
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { MAX_DEX, joinList } from "@/lib/dex";
import { evaluate } from "@/lib/achievements";
import { loadDex, memberStats } from "@/lib/progress-server";

export const dynamic = "force-dynamic";

const MISSING = "Falta ejecutar el SQL del progreso (poke-app/supabase/migrations/0010_progreso.sql) en Supabase > SQL Editor.";
const validDex = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_DEX;

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para usar tu Pokédex.", 401);
    const body = await readJson(req);
    const action = body.action;

    if (action === "get") return ok(await loadDex(me.id));

    if (action === "set" || action === "bulk") {
      const state = body.state;
      if (state !== "none" && state !== "seen" && state !== "caught") return fail("Estado no válido.");
      const list = action === "set" ? [body.dex] : Array.isArray(body.dexes) ? body.dexes : [];
      if (!list.length || list.length > MAX_DEX || !list.every(validDex)) return fail("Números de Pokédex no válidos.");
      const cur = await loadDex(me.id);
      const seen = new Set(cur.seen), caught = new Set(cur.caught);
      for (const n of list as number[]) {
        if (state === "none") { seen.delete(n); caught.delete(n); }
        else if (state === "seen") { seen.add(n); caught.delete(n); }
        else { seen.add(n); caught.add(n); }
      }
      const { error } = await db().from("dex_progress").upsert(
        { member_id: me.id, seen: joinList(seen), caught: joinList(caught), updated_at: new Date().toISOString() }, { onConflict: "member_id" });
      if (error) throw error;
      return ok({ seen: [...seen].sort((a, b) => a - b), caught: [...caught].sort((a, b) => a - b) });
    }

    if (action === "achievements") {
      const list = evaluate(await memberStats(me.id));
      return ok({ achievements: list, done: list.filter((a) => a.done).length });
    }

    return fail("Acción desconocida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "dex");
  }
}
