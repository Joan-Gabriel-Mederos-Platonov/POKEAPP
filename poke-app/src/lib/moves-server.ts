// Poke KBT · src/lib/moves-server.ts
// Datos de movimientos y aprendizajes (solo servidor; se cargan una vez y quedan en memoria).
import "server-only";
import movesData from "@/data/moves.json";
import learnsetsData from "@/data/learnsets.json";
import learnersData from "@/data/move-learners.json";
import type { Learnset, Move } from "./moves";

export const MOVES = movesData as Move[];
const BY_ID = new Map(MOVES.map((m) => [m.id, m]));
const LEARNSETS = learnsetsData as unknown as Record<string, Learnset>;
const LEARNERS = learnersData as unknown as Record<string, number[]>;

export const getMove = (id: number) => BY_ID.get(id) ?? null;
export const getLearnset = (pokemonId: number) => LEARNSETS[String(pokemonId)] ?? null;
export const getLearners = (moveId: number) => LEARNERS[String(moveId)] ?? [];
