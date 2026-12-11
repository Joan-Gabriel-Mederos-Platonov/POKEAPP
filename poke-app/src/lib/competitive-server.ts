// Poke KBT · src/lib/competitive-server.ts
// Tiers y sets de Showdown (solo servidor; los datos salen de scripts/build-competitive.mjs).
import data from "@/data/competitive.json";
import { INDEX } from "@/lib/pokedex-server";
import { TIER_ORDER, type CompSet, type Nature } from "@/lib/competitive";
import type { TypeId } from "@/lib/pokemon";

const TIERS = data.tiers as Record<string, string>;
const SETS = data.sets as Record<string, { level: number; sets: CompSet[] }>;
export const NATURES = data.natures as Nature[];

export const getTier = (id: number) => TIERS[String(id)] ?? null;
export const getSets = (id: number) => SETS[String(id)] ?? null;

export type TierEntry = { id: number; name: string; types: TypeId[]; tier: string };
/** Pokémon con tier, ordenados por tier y después por número. */
export function tierList(): TierEntry[] {
  return INDEX.filter((p) => TIERS[String(p.id)] && TIER_ORDER.has(TIERS[String(p.id)]))
    .map((p) => ({ id: p.id, name: p.name, types: p.types, tier: TIERS[String(p.id)] }))
    .sort((a, b) => (TIER_ORDER.get(a.tier)! - TIER_ORDER.get(b.tier)!) || a.id - b.id);
}
