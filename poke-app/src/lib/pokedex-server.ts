import "server-only";
import details from "@/data/pokedex-details.json";
import index from "@/data/pokedex-index.json";
import type { PokemonDetail, PokemonIndexEntry } from "./pokemon";

const DETAILS = details as unknown as Record<string, PokemonDetail>;
export const INDEX = index as PokemonIndexEntry[];

export const getPokemon = (id: number): PokemonDetail | null => DETAILS[String(id)] ?? null;
export const pokemonCount = () => INDEX.length;
const SPECIES = INDEX.filter((p) => !p.form); // calculado una sola vez y guardado en memoria
export function neighbours(id: number) {
  const species = SPECIES;
  const cur = getPokemon(id);
  if (!cur) return { prev: null, next: null };
  const i = species.findIndex((p) => p.dex === cur.dex);
  return { prev: species[i - 1] ?? null, next: species[i + 1] ?? null };
}
