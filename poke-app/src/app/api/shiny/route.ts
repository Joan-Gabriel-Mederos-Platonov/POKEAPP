// Poke KBT · src/app/api/shiny/route.ts
// Shiny hunting: cacerías de cada miembro (crear, sumar encuentros, marcar como conseguido, borrar).
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { SHINY_GAMES, SHINY_METHODS } from "@/lib/shiny";

export const dynamic = "force-dynamic";
const MISSING = "Falta ejecutar el SQL de la versión nueva (poke-app/supabase/migrations/0013_shiny_quiz_tema.sql) en Supabase > SQL Editor.";
const COLS = "id, pokemon, game, method, charm, count, note, found_at, created_at";
const MAX_COUNT = 9_999_999;

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para usar esto.", 401);
    const body = await readJson(req);
    const action = body.action;

    if (action === "list") {
      const { data, error } = await db().from("shiny_hunts").select(COLS).eq("member_id", me.id).order("created_at", { ascending: false }).limit(300);
      if (error) throw error;
      return ok({ hunts: data ?? [] });
    }

    if (action === "create") {
      const pokemon = Number(body.pokemon);
      if (!Number.isInteger(pokemon) || pokemon < 1 || pokemon > 1025) return fail("Elige un Pokémon.");
      const game = typeof body.game === "string" && SHINY_GAMES.includes(body.game) ? body.game : "Otro";
      const method = SHINY_METHODS.some((m) => m.id === body.method) ? String(body.method) : "random";
      const start = Math.max(0, Math.min(MAX_COUNT, Math.floor(Number(body.count) || 0)));
      const { count: open } = await db().from("shiny_hunts").select("id", { count: "exact", head: true }).eq("member_id", me.id).is("found_at", null);
      if ((open ?? 0) >= 30) return fail("Tienes 30 cacerías en marcha. Termina o borra alguna.");
      const { data, error } = await db().from("shiny_hunts").insert({ member_id: me.id, pokemon, game, method, charm: !!body.charm, count: start }).select(COLS).single();
      if (error) throw error;
      return ok({ hunt: data });
    }

    const id = typeof body.id === "string" ? body.id : "";
    if (!id) return fail("Falta la cacería.");
    const { data: hunt, error: e1 } = await db().from("shiny_hunts").select(COLS).eq("id", id).eq("member_id", me.id).maybeSingle();
    if (e1) throw e1;
    if (!hunt) return fail("Esa cacería no existe.", 404);
    const now = new Date().toISOString();

    if (action === "add") {
      const delta = Math.max(-1000, Math.min(1000, Math.floor(Number(body.delta) || 0)));
      const count = Math.max(0, Math.min(MAX_COUNT, hunt.count + delta));
      const { error } = await db().from("shiny_hunts").update({ count, updated_at: now }).eq("id", id);
      if (error) throw error;
      return ok({ count });
    }
    if (action === "set") {
      const count = Math.max(0, Math.min(MAX_COUNT, Math.floor(Number(body.count) || 0)));
      const { error } = await db().from("shiny_hunts").update({ count, updated_at: now }).eq("id", id);
      if (error) throw error;
      return ok({ count });
    }
    if (action === "note") {
      const note = String(body.note ?? "").slice(0, 120);
      const { error } = await db().from("shiny_hunts").update({ note, updated_at: now }).eq("id", id);
      if (error) throw error;
      return ok({ note });
    }
    if (action === "found") {
      const found_at = body.found === false ? null : now;
      const { error } = await db().from("shiny_hunts").update({ found_at, updated_at: now }).eq("id", id);
      if (error) throw error;
      return ok({ found_at });
    }
    if (action === "delete") {
      const { error } = await db().from("shiny_hunts").delete().eq("id", id);
      if (error) throw error;
      return ok();
    }
    return fail("Acción desconocida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "shiny");
  }
}
