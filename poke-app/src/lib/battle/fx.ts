// Poke KBT · src/lib/battle/fx.ts
// Qué animación toca para cada línea del protocolo de Showdown. Las animaciones en sí están en
// src/lib/battle/sd/ (adaptadas del cliente de Showdown) y las dibuja BattleStage.tsx.
import { toId } from "@/lib/teams";
import { posOf, type BState, type Side } from "./protocol";

export type Fx =
  | { id: number; kind: "move"; from: Side; fromPos: number; to: Side; toPos: number; move: string; miss: boolean; ms: number }
  | { id: number; kind: "prepare"; from: Side; fromPos: number; to: Side; toPos: number; move: string; ms: number }
  | { id: number; kind: "hit" | "heal"; side: Side; pos: number; pct: number; effect: string; from?: Side; fromPos?: number; ms: number }
  | { id: number; kind: "faint" | "switch"; side: Side; pos: number; dexId: number; ms: number }
  | { id: number; kind: "status"; side: Side; pos: number; status: string; ms: number }
  | { id: number; kind: "cant"; side: Side; pos: number; reason: string; ms: number }
  | { id: number; kind: "boost"; side: Side; pos: number; up: boolean; ms: number }
  | { id: number; kind: "shake" | "pause"; ms: number };

const sideOf = (ident: string): Side => (ident.trim().startsWith("p2") ? "p2" : "p1");
const foe = (s: Side): Side => (s === "p1" ? "p2" : "p1");

const activeMon = (st: BState, side: Side, pos = 0) => { const k = st.slots[side][pos]; return k ? st.mons[side][k] : null; };
function hpPct(state: BState, side: Side, pos: number) {
  const m = activeMon(state, side, pos);
  return m && m.maxhp ? (m.hp / m.maxhp) * 100 : 0;
}
const effectOf = (tags: string[]) => toId((tags.find((t) => t.startsWith("[from]")) ?? "").replace(/^\[from\]\s*(item:|ability:|move:)?/, ""));

/** Objetivo de un movimiento: el indicado en la línea o, si no hay, el primer rival que siga en pie. */
function target(state: BState, ident: string, from: Side, fromPos: number): [Side, number] {
  if (ident) return [sideOf(ident), posOf(ident)];
  const f = foe(from);
  const alive = state.slots[f].findIndex((k) => k && !state.mons[f][k]?.fainted);
  return [f, alive >= 0 ? alive : Math.min(fromPos, state.slots[f].length - 1)];
}

/** Efecto que corresponde a una línea (o null si no hay que animar nada). `prev` es el estado antes de aplicar la línea. */
export function fxFor(line: string, id: number, state: BState, prev: BState): Fx | null {
  if (!line.startsWith("|")) return null;
  const parts = line.slice(1).split("|");
  const [cmd, a = "", b = "", c = ""] = parts;
  const tags = parts.filter((p) => p.startsWith("["));
  switch (cmd) {
    case "move": {
      if (tags.includes("[still]") || tags.includes("[notarget]")) return null;
      const from = sideOf(a), fromPos = posOf(a);
      const anim = tags.find((t) => t.startsWith("[anim]"));
      const move = toId(anim ? anim.slice(6) : b);
      const [to, toPos] = target(state, c, from, fromPos);
      return { id, kind: "move", from, fromPos, to, toPos, move, miss: tags.includes("[miss]"), ms: 1400 };
    }
    case "-prepare": {
      const from = sideOf(a), fromPos = posOf(a);
      const [to, toPos] = target(state, c, from, fromPos);
      return { id, kind: "prepare", from, fromPos, to, toPos, move: toId(b), ms: 900 };
    }
    case "-damage": case "-heal": {
      const side = sideOf(a), pos = posOf(a);
      if (!state.slots[side][pos]) return null;
      const pct = Math.round(Math.abs(hpPct(prev, side, pos) - hpPct(state, side, pos)));
      const of = parts.find((p) => p.startsWith("[of]"));
      return { id, kind: cmd === "-damage" ? "hit" : "heal", side, pos, pct, effect: effectOf(tags), from: of ? sideOf(of.slice(4)) : undefined, fromPos: of ? posOf(of.slice(4)) : undefined, ms: 600 };
    }
    case "faint": { const side = sideOf(a), pos = posOf(a); return { id, kind: "faint", side, pos, dexId: activeMon(prev, side, pos)?.dexId ?? 0, ms: 800 }; }
    case "switch": case "drag": { const side = sideOf(a), pos = posOf(a); return { id, kind: "switch", side, pos, dexId: activeMon(state, side, pos)?.dexId ?? 0, ms: 900 }; }
    case "-status": return { id, kind: "status", side: sideOf(a), pos: posOf(a), status: b, ms: 700 };
    case "cant": return { id, kind: "cant", side: sideOf(a), pos: posOf(a), reason: toId(b.replace(/^(move|ability):\s*/, "")), ms: 700 };
    case "-activate": return toId(b) === "confusion" ? { id, kind: "cant", side: sideOf(a), pos: posOf(a), reason: "confused", ms: 700 } : null;
    case "-boost": case "-unboost": return Number(c) ? { id, kind: "boost", side: sideOf(a), pos: posOf(a), up: cmd === "-boost", ms: 500 } : null;
    case "-crit": case "-supereffective": return { id, kind: "shake", ms: 250 };
    case "turn": return { id, kind: "pause", ms: 250 };
    default: return null;
  }
}

// ---- Fondos del campo: los de Pokémon Showdown (carpeta fx/, licencia CC0) ----
export type Scene = { id: string; name: string; file: string };
export const SCENES: Scene[] = [
  { id: "pradera", name: "Pradera", file: "bg-meadow.png" },
  { id: "playa", name: "Playa", file: "bg-beach.png" },
  { id: "orilla", name: "Orilla", file: "bg-beachshore.png" },
  { id: "desierto", name: "Desierto", file: "bg-desert.png" },
  { id: "tormenta", name: "Llanura tormentosa", file: "bg-thunderplains.png" },
  { id: "ciudad", name: "Ciudad", file: "bg-city.png" },
  { id: "cueva", name: "Cueva", file: "bg-earthycave.png" },
  { id: "montana", name: "Montaña", file: "bg-mountain.png" },
  { id: "volcan", name: "Cueva volcánica", file: "bg-volcanocave.png" },
  { id: "humeda", name: "Cueva húmeda", file: "bg-dampcave.png" },
  { id: "bosque", name: "Bosque", file: "bg-forest.png" },
  { id: "rio", name: "Río", file: "bg-river.png" },
  { id: "mar", name: "Fondo marino", file: "bg-deepsea.png" },
  { id: "hielo", name: "Cueva helada", file: "bg-icecave.png" },
  { id: "ruta", name: "Ruta", file: "bg-route.png" },
];
/** Escena según una semilla (el código del combate), para que los dos jugadores vean la misma. */
export function sceneFor(seed: string): Scene {
  let h = 0;
  for (const ch of seed) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return SCENES[Math.abs(h) % SCENES.length];
}
