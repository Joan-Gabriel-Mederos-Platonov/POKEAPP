// Poke KBT · src/lib/moves.ts
// Tipos y ayudas de movimientos y objetos (sirven en servidor y navegador).
import type { TypeId } from "./pokemon";

export type MoveCat = "fisico" | "especial" | "estado";
export type Move = {
  id: number; slug: string; name: string; nameEn: string; type: TypeId; cat: MoveCat;
  power: number | null; acc: number | null; pp: number | null; prio: number; gen: number;
  target: string; chance: number | null; crit: number; drain: number; heal: number; hits: [number, number] | null; text: string;
};
export type Item = { id: number; slug: string; name: string; cat: string; pocket: string; cost: number; fling: number | null; text: string };
export type Learnset = { vg: string; lv: [number, number][]; tm: [number, number][]; egg: number[]; tutor: number[] };

export const CAT_NAME: Record<MoveCat, string> = { fisico: "Físico", especial: "Especial", estado: "Estado" };
export const CAT_COLOR: Record<MoveCat, string> = { fisico: "#ff7a45", especial: "#5b8cff", estado: "#9b96ad" };

export const itemSprite = (slug: string) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${slug}.png`;
export const dash = (v: number | null) => (v === null ? "—" : String(v));
