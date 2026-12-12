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
export const PVP_FORMATS: { id: string; name: string; team: boolean; doubles?: boolean }[] = [
  { id: "gen9randombattle", name: "Random Battle (equipos al azar)", team: false },
  { id: "gen9ou", name: "OU (9ª gen) con tu equipo", team: true },
  { id: "gen9ubers", name: "Ubers (9ª gen) con tu equipo", team: true },
  { id: "gen9uu", name: "UU (9ª gen) con tu equipo", team: true },
  { id: "gen9monotype", name: "Monotipo (9ª gen) con tu equipo", team: true },
  { id: "gen9anythinggoes", name: "Anything Goes (9ª gen) con tu equipo", team: true },
  { id: "gen9customgame", name: "Libre (sin reglas) con tu equipo", team: true },
  { id: "gen9randomdoublesbattle", name: "Dobles Random (equipos al azar)", team: false, doubles: true },
  { id: "gen9doublesou", name: "Dobles OU con tu equipo", team: true, doubles: true },
  { id: "gen9vgc2025regi", name: "Dobles VGC 2025 Reg. I con tu equipo (llevas 4 de 6)", team: true, doubles: true },
  { id: "gen9doublescustomgame", name: "Dobles libre (sin reglas) con tu equipo", team: true, doubles: true },
];
/** Resumen de un combate en curso que se puede ver como espectador. */
export type LiveBattle = { id: string; format: string; turn: number; updated_at: string; p1: { id: string; name: string }; p2: { id: string; name: string }; mine: boolean };
/** Lo que ve un espectador: el registro público del combate (sin las elecciones pendientes ni los equipos ocultos). */
export type SpectatorView = {
  id: string; code: string; format: string; status: BattleStatus; seq: number; turn: number; updated_at: string;
  p1: string; p2: string; log: string; winner: "p1" | "p2" | "tie" | null; mine: boolean;
};
export const isDoublesFormat = (full: string) => PVP_FORMATS.find((f) => f.id === splitFormat(full).base)?.doubles ?? false;
export const pvpFormatName = (full: string) => {
  const { base, gen } = splitFormat(full);
  const name = PVP_FORMATS.find((f) => f.id === base)?.name.replace(/ \(equipos al azar\)| con tu equipo/, "") ?? base;
  return gen ? `${name} · solo ${genLabel(gen)}` : name;
};
const CHOICE_PART = /^(move [1-4]( -?[1-3])?( terastallize)?|switch [1-6]|pass|team [1-6]{1,6}|default)$/;
/** ¿Es una jugada con forma válida? En dobles van varias separadas por coma ("move 1 2, switch 3"). */
export const validChoice = (c: string, doubles = false) => {
  const parts = c.split(", ");
  // En dobles no se admite "default": el motor lo guarda sin objetivo y al volver a simular el combate se rompería
  return parts.length >= 1 && parts.length <= 3 && parts.every((p) => CHOICE_PART.test(p) && !(doubles && p === "default"));
};
export const PVP_POLL_MS = 2500;
export const CLAIM_AFTER_MS = 3 * 60 * 1000;
