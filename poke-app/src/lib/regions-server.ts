import "server-only";
import dex from "@/data/regional-dex.json";
import { INDEX } from "./pokedex-server";
import type { PokemonIndexEntry } from "./pokemon";

const DEX = dex as Record<string, { name: string; ids: number[] }[]>;
const BY_ID = new Map(INDEX.map((p) => [p.id, p]));

export const pokemonById = (id: number) => BY_ID.get(id) ?? null;
export type DexEntry = Pick<PokemonIndexEntry, "id" | "name" | "types">;
export function regionalDex(slug: string) {
  return (DEX[slug] ?? []).map((d) => ({
    name: d.name,
    list: d.ids.map((id) => BY_ID.get(id)).filter((p) => p !== undefined).map((p) => ({ id: p.id, name: p.name, types: p.types })) as DexEntry[],
  }));
}
export const regionalCount = (slug: string) => new Set((DEX[slug] ?? []).flatMap((d) => d.ids)).size;
