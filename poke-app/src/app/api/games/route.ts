// Poke KBT · src/app/api/games/route.ts
// Juegos: trivia semanal (una respuesta por semana y clasificación) y progreso del juego de siluetas.
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { publicQuestions, weekId, weeklyQuestions } from "@/lib/trivia";

export const dynamic = "force-dynamic";

const MISSING = "Falta ejecutar el SQL de los juegos (poke-app/supabase/migrations/0009_juegos.sql) en Supabase > SQL Editor.";
const MAX_DEX = 1025;

async function names(ids: string[]) {
  const uniq = [...new Set(ids)];
  if (!uniq.length) return new Map<string, string>();
  const { data, error } = await db().from("members").select("id, display_name").in("id", uniq);
  if (error) throw error;
  return new Map((data ?? []).map((m) => [m.id as string, m.display_name as string]));
}
const parseFound = (s: string) => s.split(",").map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= MAX_DEX);

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para jugar.", 401);
    const body = await readJson(req);
    const action = body.action;

    if (action === "trivia") {
      const week = weekId();
      const qs = weeklyQuestions(week);
      const [mine, all] = await Promise.all([
        db().from("trivia_answers").select("answers, score").eq("member_id", me.id).eq("week", week).maybeSingle(),
        db().from("trivia_answers").select("member_id, week, score, created_at"),
      ]);
      if (mine.error) throw mine.error;
      if (all.error) throw all.error;
      const rows = (all.data ?? []) as { member_id: string; week: string; score: number; created_at: string }[];
      const nameMap = await names(rows.map((r) => r.member_id));
      const weekBoard = rows.filter((r) => r.week === week).sort((a, b) => b.score - a.score || a.created_at.localeCompare(b.created_at))
        .map((r) => ({ name: nameMap.get(r.member_id) ?? "?", score: r.score, me: r.member_id === me.id }));
      const totals = new Map<string, { score: number; weeks: number }>();
      for (const r of rows) { const t = totals.get(r.member_id) ?? { score: 0, weeks: 0 }; t.score += r.score; t.weeks++; totals.set(r.member_id, t); }
      const allBoard = [...totals.entries()].sort((a, b) => b[1].score - a[1].score).slice(0, 15)
        .map(([id, t]) => ({ name: nameMap.get(id) ?? "?", score: t.score, weeks: t.weeks, me: id === me.id }));
      const result = mine.data ? {
        answers: String(mine.data.answers).split(",").map(Number), score: mine.data.score,
        correct: qs.map((q) => q.correct), explain: qs.map((q) => q.explain),
      } : null;
      return ok({ week, questions: publicQuestions(qs), result, weekBoard, allBoard });
    }

    if (action === "trivia_answer") {
      const week = weekId();
      const qs = weeklyQuestions(week);
      const answers = Array.isArray(body.answers) ? body.answers.map(Number) : [];
      if (answers.length !== qs.length || answers.some((a, i) => !Number.isInteger(a) || a < 0 || a >= qs[i].options.length)) return fail("Responde las 5 preguntas.");
      const score = answers.reduce((s, a, i) => s + (a === qs[i].correct ? 1 : 0), 0);
      const { error } = await db().from("trivia_answers").insert({ member_id: me.id, week, answers: answers.join(","), score });
      if (error) {
        if (error.code === "23505") return fail("Ya has respondido la trivia de esta semana. ¡Vuelve el lunes!");
        throw error;
      }
      return ok({ score, correct: qs.map((q) => q.correct), explain: qs.map((q) => q.explain) });
    }

    if (action === "guess") {
      const [mine, all] = await Promise.all([
        db().from("guess_progress").select("found").eq("member_id", me.id).maybeSingle(),
        db().from("guess_progress").select("member_id, found"),
      ]);
      if (mine.error) throw mine.error;
      if (all.error) throw all.error;
      const rows = (all.data ?? []) as { member_id: string; found: string }[];
      const nameMap = await names(rows.map((r) => r.member_id));
      const board = rows.map((r) => ({ name: nameMap.get(r.member_id) ?? "?", count: parseFound(r.found).length, me: r.member_id === me.id }))
        .filter((r) => r.count > 0).sort((a, b) => b.count - a.count).slice(0, 15);
      return ok({ found: parseFound(String(mine.data?.found ?? "")), board });
    }

    if (action === "guess_save") {
      const list = Array.isArray(body.found) ? body.found.map(Number) : [];
      const found = [...new Set(list.filter((n) => Number.isInteger(n) && n >= 1 && n <= MAX_DEX))].sort((a, b) => a - b);
      const { error } = await db().from("guess_progress").upsert({ member_id: me.id, found: found.join(","), updated_at: new Date().toISOString() }, { onConflict: "member_id" });
      if (error) throw error;
      return ok({ count: found.length });
    }

    if (action === "guess_reset") {
      const { error } = await db().from("guess_progress").upsert({ member_id: me.id, found: "", updated_at: new Date().toISOString() }, { onConflict: "member_id" });
      if (error) throw error;
      return ok();
    }

    return fail("Acción desconocida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "games");
  }
}
