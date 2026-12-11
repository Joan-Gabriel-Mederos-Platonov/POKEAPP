// Poke KBT · src/lib/competitive.ts
// Tiers, roles y fórmulas de estadísticas (compartido entre servidor y navegador).

export type StatKey = "hp" | "atk" | "def" | "spa" | "spd" | "spe";
export const STAT_KEYS: StatKey[] = ["hp", "atk", "def", "spa", "spd", "spe"];
export const STAT_SHORT: Record<StatKey, string> = { hp: "PS", atk: "Ataque", def: "Defensa", spa: "At. Esp.", spd: "Def. Esp.", spe: "Velocidad" };
export type Nature = { id: string; name: string; up: StatKey | null; down: StatKey | null };
export type CompSet = { role: string; moves: (number | string)[]; abilities: string[]; tera: string[] };

// De más fuerte a más débil. "BL" = demasiado fuerte para su tier pero no para el de arriba.
export const TIERS: { id: string; name: string; text: string }[] = [
  { id: "AG", name: "Anything Goes", text: "Todo vale: ni siquiera se prohíben los Pokémon de Uber." },
  { id: "Uber", name: "Uber", text: "Los más poderosos: casi todos los legendarios de portada y amenazas que rompen el juego." },
  { id: "OU", name: "OverUsed (OU)", text: "El formato estándar de Smogon y el más jugado. Lo que más se usa en competitivo de individuales." },
  { id: "UUBL", name: "UU BL", text: "Demasiado fuertes para UU, pero no se usan lo suficiente en OU." },
  { id: "UU", name: "UnderUsed (UU)", text: "Pokémon muy buenos que no se usan tanto en OU." },
  { id: "RUBL", name: "RU BL", text: "Demasiado fuertes para RU." },
  { id: "RU", name: "RarelyUsed (RU)", text: "Un paso por debajo de UU." },
  { id: "NUBL", name: "NU BL", text: "Demasiado fuertes para NU." },
  { id: "NU", name: "NeverUsed (NU)", text: "Pokémon menos usados, con muchas sorpresas." },
  { id: "PUBL", name: "PU BL", text: "Demasiado fuertes para PU." },
  { id: "PU", name: "PU", text: "Uno de los tiers más bajos con formato propio." },
  { id: "ZUBL", name: "ZU BL", text: "Demasiado fuertes para ZU." },
  { id: "ZU", name: "ZeroUsed (ZU)", text: "El tier más bajo de evoluciones finales." },
  { id: "NFE", name: "NFE", text: "Not Fully Evolved: Pokémon que aún pueden evolucionar." },
  { id: "LC", name: "Little Cup (LC)", text: "Primeras formas que pueden evolucionar, a nivel 5." },
];
export const TIER_ORDER = new Map(TIERS.map((t, i) => [t.id, i]));

export const ROLE_NAME: Record<string, string> = {
  "Fast Attacker": "Atacante rápido", "Bulky Attacker": "Atacante resistente", "Setup Sweeper": "Barredor con mejoras",
  "Bulky Setup": "Mejoras resistente", "Fast Bulky Setup": "Mejoras rápido y resistente", "Wallbreaker": "Rompemuros",
  "Bulky Support": "Apoyo resistente", "Fast Support": "Apoyo rápido", "Tera Blast user": "Usuario de Teraexplosión", "AV Pivot": "Pivote con Chaleco Asalto",
};

/** Estadística final (fórmula oficial desde la 3ª generación). */
export function calcStat(key: StatKey, base: number, iv: number, ev: number, level: number, nature: Nature | null) {
  if (key === "hp") return base === 1 ? 1 : Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100) + level + 10;
  const raw = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100) + 5;
  const mult = nature?.up === key ? 1.1 : nature?.down === key ? 0.9 : 1;
  return Math.floor(raw * mult);
}
export const EV_MAX = 252;
export const EV_TOTAL = 510;
