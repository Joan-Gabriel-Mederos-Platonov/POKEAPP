// Poke KBT · src/lib/battle/genteam.ts
// Equipo al azar formado solo por Pokémon de una generación: se generan equipos de Random Battle y se quedan los que encajan.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { genOfDex } from "@/lib/gens";

export function genRandomTeam(Teams: any, Dex: any, gen: number, size: number, level?: number): any[] {
  const picked: any[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 400 && picked.length < size; i++) {
    for (const s of Teams.generate("gen9randombattle")) {
      const sp = Dex.species.get(s.species);
      if (!sp.exists || genOfDex(sp.num) !== gen || seen.has(sp.baseSpecies)) continue;
      seen.add(sp.baseSpecies);
      if (level) s.level = level;
      picked.push(s);
      if (picked.length >= size) break;
    }
  }
  if (!picked.length) throw new Error("No hay equipos al azar para esa generación");
  return picked;
}
