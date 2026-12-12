// Poke KBT · src/lib/gens.ts
// Generaciones por número de Pokédex nacional, y comprobación de equipos "solo de la generación N".
import index from "@/data/pokedex-index.json";

const LAST_DEX = [151, 251, 386, 493, 649, 721, 809, 905, 1025];
export const GENS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const genOfDex = (n: number) => { const i = LAST_DEX.findIndex((m) => n <= m); return i < 0 ? 9 : i + 1; };
export const genLabel = (g: number) => `${g}ª generación`;

/** Formato guardado en la base de datos: "gen9ou" o, con límite de generación, "gen9ou@g3". */
export const splitFormat = (f: string): { base: string; gen: number } => {
  const m = /^(.*)@g([1-9])$/.exec(f);
  return m ? { base: m[1], gen: Number(m[2]) } : { base: f, gen: 0 };
};
export const joinFormat = (base: string, gen: number) => (gen ? `${base}@g${gen}` : base);

let dexOf: Map<number, number> | null = null;
/** Número de Pokédex nacional de un id de la web (las formas tienen ids altos). */
export function nationalDex(id: number): number {
  dexOf ??= new Map((index as { id: number; dex: number }[]).map((p) => [p.id, p.dex]));
  return dexOf.get(id) ?? id;
}

/** Avisos de los Pokémon del equipo que no son de la generación pedida. */
export function teamGenProblems(sets: { species: number; nickname: string }[], gen: number, nameOf: (id: number) => string): string[] {
  if (!gen) return [];
  const bad = sets.filter((s) => genOfDex(nationalDex(s.species)) !== gen).map((s) => nameOf(s.species));
  return bad.length ? [`${bad.join(", ")} no ${bad.length === 1 ? "es" : "son"} de la ${genLabel(gen)}.`] : [];
}
