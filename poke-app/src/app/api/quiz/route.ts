// Poke KBT · src/app/api/quiz/route.ts
// Quiz «Adivina el Pokémon»: empezar partida, enviar respuestas y ranking del grupo (mejor partida de cada miembro).
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { QUIZ_LEN, QUIZ_MODES, checkSeed, isMode, newSeed, quizQuestions } from "@/lib/quiz";

export const dynamic = "force-dynamic";
const MISSING = "Falta ejecutar el SQL de la versión nueva (poke-app/supabase/migrations/0013_shiny_quiz_tema.sql) en Supabase > SQL Editor.";

type Row = { member_id: string; mode: string; score: number; ms: number };

async function board(meId: string, mode: string) {
  const { data, error } = await db().from("quiz_runs").select("member_id, mode, score, ms").eq("mode", mode).order("score", { ascending: false }).order("ms", { ascending: true }).limit(500);
  if (error) throw error;
  const best = new Map<string, Row>(); const plays = new Map<string, number>();
  for (const r of (data ?? []) as Row[]) { plays.set(r.member_id, (plays.get(r.member_id) ?? 0) + 1); if (!best.has(r.member_id)) best.set(r.member_id, r); }
  const top = [...best.values()].slice(0, 10);
  const ids = top.map((r) => r.member_id);
  const { data: ms } = ids.length ? await db().from("members").select("id, display_name").in("id", ids) : { data: [] };
  const names = new Map((ms ?? []).map((m: { id: string; display_name: string }) => [m.id, m.display_name]));
  return top.map((r) => ({ name: names.get(r.member_id) ?? "?", score: r.score, ms: r.ms, plays: plays.get(r.member_id) ?? 1, me: r.member_id === meId }));
}

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para jugar.", 401);
    const body = await readJson(req);
    const mode = body.mode;
    if (!isMode(mode)) return fail("Modo no válido.");

    if (action(body) === "board") return ok({ board: await board(me.id, mode) });

    if (action(body) === "start") {
      const seed = newSeed(me.id, mode);
      // Se manda solo lo necesario para jugar; la respuesta correcta se queda en el servidor.
      return ok({ seed, questions: quizQuestions(seed).map((q) => ({ id: q.id, options: q.options })), label: QUIZ_MODES.find((m) => m.id === mode)?.label });
    }

    if (action(body) === "finish") {
      if (!checkSeed(me.id, mode, body.seed)) return fail("La partida ha caducado. Empieza otra.");
      const qs = quizQuestions(String(body.seed));
      const answers = Array.isArray(body.answers) ? body.answers.map(Number) : [];
      if (answers.length !== QUIZ_LEN) return fail("Faltan respuestas.");
      const score = answers.reduce((s, a, i) => s + (a === qs[i].correct ? 1 : 0), 0);
      const ms = Math.max(1000 * QUIZ_LEN * 0.4, Math.min(3_600_000, Math.floor(Number(body.ms) || 0)));
      const { error } = await db().from("quiz_runs").insert({ member_id: me.id, seed: String(body.seed), mode, score, ms });
      if (error) {
        if (error.code === "23505") return fail("Esta partida ya estaba enviada.");
        throw error;
      }
      return ok({ score, correct: qs.map((q) => q.correct), board: await board(me.id, mode) });
    }
    return fail("Acción desconocida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "quiz");
  }
}
const action = (b: Record<string, unknown>) => b.action;
