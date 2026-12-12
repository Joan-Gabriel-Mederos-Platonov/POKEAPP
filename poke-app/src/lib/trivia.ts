// Poke KBT · src/lib/trivia.ts
// Trivia semanal: 5 preguntas generadas a partir de los datos de la web, iguales para todos durante la semana.
// Solo servidor (las respuestas correctas no se mandan al navegador hasta responder).
import "server-only";
import { INDEX, getPokemon } from "@/lib/pokedex-server";
import { MOVES } from "@/lib/moves-server";
import { EFFICACY, GENERATIONS, TYPES, TYPE_NAME, type TypeId } from "@/lib/pokemon";

export type Question = { text: string; image?: number; silhouette?: boolean; options: string[]; correct: number; explain: string };
export type PublicQuestion = Omit<Question, "correct" | "explain">;

/** Semana ISO (lunes a domingo, hora de Madrid), p. ej. "2026-W50". */
export function weekId(d = new Date()): string {
  const local = new Date(d.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
  const t = new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const year = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

function rng(seedText: string) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) { h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const SPECIES = INDEX.filter((p) => !p.form);
const typeLabel = (types: TypeId[]) => types.map((t) => TYPE_NAME[t]).join(" / ");

export function weeklyQuestions(week: string): Question[] {
  const r = rng(`poke-kbt-${week}`);
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)];
  const shuffle = <T,>(arr: T[]) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const build = (text: string, right: string, wrong: string[], explain: string, extra: Partial<Question> = {}): Question => {
    const options = shuffle([right, ...shuffle([...new Set(wrong.filter((w) => w !== right))]).slice(0, 3)]);
    return { text, options, correct: options.indexOf(right), explain, ...extra };
  };

  const makers: (() => Question)[] = [
    // ¿Qué Pokémon es este? (silueta)
    () => {
      const p = pick(SPECIES);
      const others = shuffle(SPECIES.filter((x) => x.id !== p.id && x.gen === p.gen)).slice(0, 3).map((x) => x.name);
      return build("¿Quién es ese Pokémon?", p.name, others, `Es ${p.name}.`, { image: p.id, silhouette: true });
    },
    // ¿De qué tipo es X?
    () => {
      const p = pick(SPECIES);
      const right = typeLabel(p.types);
      const wrong = shuffle(SPECIES).map((x) => typeLabel(x.types)).filter((t) => t !== right);
      return build(`¿De qué tipo es ${p.name}?`, right, wrong.slice(0, 20), `${p.name} es de tipo ${right}.`, { image: p.id });
    },
    // ¿En qué generación debutó?
    () => {
      const p = pick(SPECIES);
      const g = GENERATIONS.find((x) => x.gen === p.gen)!;
      const label = (x: typeof g) => `${x.label} (${x.name})`;
      return build(`¿En qué generación apareció por primera vez ${p.name}?`, label(g), GENERATIONS.filter((x) => x.gen !== p.gen).map(label), `${p.name} es de la ${g.label}, región de ${g.name}.`, { image: p.id });
    },
    // Tipo súper eficaz
    () => {
      const def = pick(TYPES).id;
      const strong = TYPES.filter((t) => EFFICACY[t.id][def] === 2);
      if (!strong.length) return makers[1]();
      const right = pick(strong).id;
      const wrong = TYPES.filter((t) => EFFICACY[t.id][def] <= 1).map((t) => TYPE_NAME[t.id]);
      return build(`¿Qué tipo de ataque es súper eficaz contra el tipo ${TYPE_NAME[def]}?`, TYPE_NAME[right], wrong, `${TYPE_NAME[def]} es débil a: ${strong.map((t) => TYPE_NAME[t.id]).join(", ")}.`);
    },
    // Inmunidad
    () => {
      const pairs = TYPES.flatMap((a) => TYPES.filter((d) => EFFICACY[a.id][d.id] === 0).map((d) => [a.id, d.id] as const));
      const [atk, def] = pick(pairs);
      const wrong = TYPES.filter((t) => EFFICACY[atk][t.id] !== 0).map((t) => TYPE_NAME[t.id]);
      return build(`¿Qué tipo es inmune a los ataques de tipo ${TYPE_NAME[atk]}?`, TYPE_NAME[def], wrong, `Los ataques de tipo ${TYPE_NAME[atk]} no afectan al tipo ${TYPE_NAME[def]}.`);
    },
    // Tipo de un movimiento
    () => {
      const known = MOVES.filter((m) => m.power && m.power >= 60 && m.gen <= 9);
      const m = pick(known);
      return build(`¿De qué tipo es el movimiento ${m.name}?`, TYPE_NAME[m.type as TypeId], TYPES.map((t) => TYPE_NAME[t.id]), `${m.name} es de tipo ${TYPE_NAME[m.type as TypeId]}.`);
    },
    // Estadística más alta
    () => {
      const stat = pick(["atk", "spe", "hp", "def"] as const);
      const statName = { atk: "Ataque", spe: "Velocidad", hp: "PS", def: "Defensa" }[stat];
      const four = shuffle(SPECIES.filter((p) => !p.legendary && !p.mythical)).slice(0, 4).map((p) => getPokemon(p.id)!);
      const values = four.map((p) => p.stats[stat]);
      if (new Set(values).size < 4) return makers[0]();
      const best = four[values.indexOf(Math.max(...values))];
      return build(`¿Cuál de estos Pokémon tiene más ${statName} base?`, best.name, four.filter((p) => p !== best).map((p) => p.name),
        four.map((p) => `${p.name}: ${p.stats[stat]}`).join(" · "));
    },
    // Total de estadísticas (legendario)
    () => {
      const legends = SPECIES.filter((p) => p.legendary || p.mythical);
      const p = pick(legends);
      const g = GENERATIONS.find((x) => x.gen === p.gen)!;
      const others = shuffle(legends.filter((x) => x.gen !== p.gen)).slice(0, 3).map((x) => x.name);
      return build(`¿Cuál de estos legendarios o singulares es de ${g.name}?`, p.name, others, `${p.name} es de la ${g.label} (${g.name}).`);
    },
  ];
  const order = shuffle(makers.map((_, i) => i)).slice(0, 5);
  return order.map((i) => makers[i]());
}

export const publicQuestions = (qs: Question[]): PublicQuestion[] => qs.map(({ text, image, silhouette, options }) => ({ text, image, silhouette, options }));
