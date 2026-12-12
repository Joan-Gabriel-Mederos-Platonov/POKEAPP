// Poke KBT · src/app/api/intercambios/route.ts
// Intercambios «busco / ofrezco»: listar, crear, cerrar/reabrir y borrar (el propio; el administrador, cualquiera).
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest, isAdmin } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { TRADE_LIMITS, type TradeRow } from "@/lib/trades";
import { SHINY_GAMES } from "@/lib/shiny";
import index from "@/data/pokedex-index.json";

export const dynamic = "force-dynamic";
const MISSING = "Falta ejecutar el SQL de intercambios (poke-app/supabase/migrations/0014_intercambios.sql) en Supabase > SQL Editor.";
const IDS = new Set((index as { id: number }[]).map((p) => p.id));
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para ver los intercambios.", 401);
    const admin = isAdmin(req);
    const body = await readJson(req);
    const action = body.action;

    if (action === "list") {
      // Abiertos siempre; los cerrados, solo los últimos 7 días.
      const since = new Date(Date.now() - 7 * 86400_000).toISOString();
      const { data, error } = await db().from("trades").select("id,member_id,kind,pokemon,game,note,shiny,status,created_at")
        .or(`status.eq.open,closed_at.gte.${since}`).order("created_at", { ascending: false }).limit(400);
      if (error) throw error;
      const rows = data ?? [];
      const ids = [...new Set(rows.map((r) => r.member_id as string))];
      const nm = new Map<string, string>();
      if (ids.length) {
        const { data: ms, error: e2 } = await db().from("members").select("id,display_name").in("id", ids);
        if (e2) throw e2;
        for (const m of ms ?? []) nm.set(m.id as string, m.display_name as string);
      }
      const trades: TradeRow[] = rows.map((r) => ({
        id: r.id, kind: r.kind, pokemon: r.pokemon, game: r.game, note: r.note, shiny: r.shiny, status: r.status, created_at: r.created_at,
        author: nm.get(r.member_id) ?? "Miembro", mine: r.member_id === me.id, canDelete: r.member_id === me.id || admin,
      }));
      return ok({ trades, admin });
    }

    if (action === "create") {
      const kind = body.kind === "ofrezco" ? "ofrezco" : "busco";
      const pokemon = Number(body.pokemon);
      if (!IDS.has(pokemon)) return fail("Elige un Pokémon de la lista.");
      const game = typeof body.game === "string" && SHINY_GAMES.includes(body.game) ? body.game : "";
      const note = typeof body.note === "string" ? body.note.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, TRADE_LIMITS.note) : "";
      const { count, error: cErr } = await db().from("trades").select("id", { count: "exact", head: true }).eq("member_id", me.id).eq("status", "open");
      if (cErr) throw cErr;
      if ((count ?? 0) >= TRADE_LIMITS.open) return fail(`Ya tienes ${TRADE_LIMITS.open} anuncios abiertos. Cierra o borra alguno.`);
      const { data, error } = await db().from("trades").insert({ member_id: me.id, kind, pokemon, game, note, shiny: body.shiny === true }).select("id").single();
      if (error) throw error;
      return ok({ id: data.id });
    }

    if (action === "close" || action === "reopen" || action === "delete") {
      if (!uuid(body.id)) return fail("Ese anuncio no existe.");
      const { data: old, error } = await db().from("trades").select("member_id").eq("id", body.id).maybeSingle();
      if (error) throw error;
      if (!old) return ok();
      if (old.member_id !== me.id && !admin) return fail("Solo quien lo publicó puede cambiarlo.", 403);
      const q = action === "delete" ? db().from("trades").delete().eq("id", body.id)
        : db().from("trades").update(action === "close" ? { status: "closed", closed_at: new Date().toISOString() } : { status: "open", closed_at: null }).eq("id", body.id);
      const { error: e2 } = await q;
      if (e2) throw e2;
      return ok();
    }

    return fail("Acción desconocida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "intercambios");
  }
}
