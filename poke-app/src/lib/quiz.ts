// Poke KBT · src/lib/quiz.ts
// Quiz «Adivina el Pokémon» (sprite pixelado, borroso o grito): 10 preguntas por partida.
// Solo servidor. Cada partida lleva una semilla firmada; con ella el servidor regenera las preguntas y corrige.
import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { INDEX } from "@/lib/pokedex-server";
import { memberSecret, safeEqual } from "@/lib/security";

export const QUIZ_LEN = 10;
export const QUIZ_MODES = [
  { id: "pixel", label: "Sprite pixelado", text: "El sprite aparece muy pixelado. ¿Sabes quién es?" },
  { id: "blur", label: "Sprite borroso", text: "Un sprite desenfocado. Fíjate en la forma y los colores." },
  { id: "cry", label: "Por su grito", text: "Escucha el grito y adivina el Pokémon. Necesitas sonido." },
] as const;
export type QuizMode = (typeof QUIZ_MODES)[number]["id"];
export const isMode = (v: unknown): v is QuizMode => QUIZ_MODES.some((m) => m.id === v);

const SPECIES = INDEX.filter((p) => !p.form);
const MAX_AGE_MS = 60 * 60_000;

function rng(seedText: string) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) { h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const sign = (body: string) => createHmac("sha256", memberSecret()).update(`quiz:${body}`).digest("base64url").slice(0, 22);

/** Semilla nueva con firma: «tiempo.aleatorio.firma» (el tiempo evita partidas guardadas durante días). */
export function newSeed(memberId: string, mode: QuizMode): string {
  const body = `${Date.now().toString(36)}.${randomBytes(6).toString("base64url")}`;
  return `${body}.${sign(`${memberId}:${mode}:${body}`)}`;
}
export function checkSeed(memberId: string, mode: QuizMode, seed: unknown): boolean {
  if (typeof seed !== "string") return false;
  const [t, r, s] = seed.split(".");
  if (!t || !r || !s) return false;
  const age = Date.now() - parseInt(t, 36);
  if (!(age >= 0 && age < MAX_AGE_MS)) return false;
  return safeEqual(s, sign(`${memberId}:${mode}:${t}.${r}`));
}

export type QuizQuestion = { id: number; options: string[]; correct: number };
export function quizQuestions(seed: string): QuizQuestion[] {
  const r = rng(`poke-quiz-${seed}`);
  const used = new Set<number>();
  const out: QuizQuestion[] = [];
  while (out.length < QUIZ_LEN) {
    const p = SPECIES[Math.floor(r() * SPECIES.length)];
    if (used.has(p.id)) continue;
    used.add(p.id);
    const names = new Set<string>([p.name]);
    while (names.size < 4) names.add(SPECIES[Math.floor(r() * SPECIES.length)].name);
    const opts = [...names];
    for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    out.push({ id: p.id, options: opts, correct: opts.indexOf(p.name) });
  }
  return out;
}
