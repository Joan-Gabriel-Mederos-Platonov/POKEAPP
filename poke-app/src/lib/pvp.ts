// Poke KBT · src/lib/pvp.ts
// Tipos compartidos de los combates entre miembros.
import { genLabel, splitFormat } from "@/lib/gens";
export type BattleStatus = "waiting" | "active" | "finished" | "cancelled";
export type BattleSummary = {
  id: string; code: string; format: string; status: BattleStatus; turn: number; updated_at: string; created_at: string;
  p1: { id: string; name: string }; p2: { id: string; name: string } | null; winner_id: string | null; mine: boolean;
};
export type BattleView = {
  id: string; code: string; format: string; status: BattleStatus; seq: number; turn: number; updated_at: string;
  side: "p1" | "p2"; me: string; opponent: string; log: string; request: string | null; chosen: boolean;
  winner: "me" | "opponent" | "tie" | null; canClaim: boolean;
};
export const PVP_FORMATS = [
  { id: "gen9randombattle", name: "Random Battle (equipos al azar)", team: false },
  { id: "gen9ou", name: "OU (9ª gen) con tu equipo", team: true },
  { id: "gen9ubers", name: "Ubers (9ª gen) con tu equipo", team: true },
  { id: "gen9uu", name: "UU (9ª gen) con tu equipo", team: true },
  { id: "gen9monotype", name: "Monotipo (9ª gen) con tu equipo", team: true },
  { id: "gen9anythinggoes", name: "Anything Goes (9ª gen) con tu equipo", team: true },
  { id: "gen9customgame", name: "Libre (sin reglas) con tu equipo", team: true },
];
export const pvpFormatName = (full: string) => {
  const { base, gen } = splitFormat(full);
  const name = PVP_FORMATS.find((f) => f.id === base)?.name.replace(/ \(equipos al azar\)| con tu equipo/, "") ?? base;
  return gen ? `${name} · solo ${genLabel(gen)}` : name;
};
export const PVP_POLL_MS = 2500;
export const CLAIM_AFTER_MS = 3 * 60 * 1000;
