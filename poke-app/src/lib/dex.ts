// Poke KBT · src/lib/dex.ts
// Pokédex personal: reglas y cálculos compartidos entre servidor y navegador.
import regional from "@/data/regional-dex.json";
import { GENS, genOfDex } from "./gens";

export const MAX_DEX = 1025;
export type DexState = "none" | "seen" | "caught";
export type DexData = { seen: number[]; caught: number[] };

/** "1,4,25" → [1,4,25] (solo números válidos, sin repetir). */
export const parseList = (s: string | null | undefined): number[] =>
  [...new Set(String(s ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= MAX_DEX))].sort((a, b) => a - b);
export const joinList = (l: Iterable<number>) => [...new Set(l)].sort((a, b) => a - b).join(",");

export type Progress = { name: string; total: number; seen: number; caught: number };

const count = (ids: number[], seen: Set<number>, caught: Set<number>) =>
  ({ total: ids.length, seen: ids.filter((i) => seen.has(i) || caught.has(i)).length, caught: ids.filter((i) => caught.has(i)).length });

/** Progreso nacional, por generación y por Pokédex regional (cada juego). */
export function progressFor(data: DexData) {
  const seen = new Set(data.seen), caught = new Set(data.caught);
  const all = Array.from({ length: MAX_DEX }, (_, i) => i + 1);
  const national: Progress = { name: "Pokédex nacional", ...count(all, seen, caught) };
  const byGen: Progress[] = GENS.map((g) => ({ name: `${g}ª generación`, ...count(all.filter((n) => genOfDex(n) === g), seen, caught) }));
  const byGame: Progress[] = [];
  for (const dexes of Object.values(regional as Record<string, { name: string; ids: number[] }[]>)) {
    for (const d of dexes) byGame.push({ name: d.name, ...count(d.ids, seen, caught) });
  }
  return { national, byGen, byGame };
}

export const pct = (p: { total: number; caught: number }) => (p.total ? Math.round((p.caught / p.total) * 100) : 0);
