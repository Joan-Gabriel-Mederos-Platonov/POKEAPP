// Poke KBT · src/lib/battle/fx.ts
// Qué animación toca para cada línea del protocolo de Showdown. Las animaciones en sí están en
// src/lib/battle/sd/ (adaptadas del cliente de Showdown) y las dibuja BattleStage.tsx.
import { toId } from "@/lib/teams";
import type { BState, Side } from "./protocol";

export type Fx =
  | { id: number; kind: "move"; from: Side; to: Side; move: string; miss: boolean; ms: number }
  | { id: number; kind: "prepare"; from: Side; to: Side; move: string; ms: number }
  | { id: number; kind: "hit" | "heal"; side: Side; pct: number; effect: string; from?: Side; ms: number }
  | { id: number; kind: "faint" | "switch"; side: Side; dexId: number; ms: number }
  | { id: number; kind: "status"; side: Side; status: string; ms: number }
  | { id: number; kind: "cant"; side: Side; reason: string; ms: number }
  | { id: number; kind: "boost"; side: Side; up: boolean; ms: number }
  | { id: number; kind: "shake"; eff?: "super"; ms: number }
  | { id: number; kind: "eff"; eff: "resist" | "immune"; ms: number }
  | { id: number; kind: "pause"; ms: number };

const sideOf = (ident: string): Side => (ident.trim().startsWith("p2") ? "p2" : "p1");
const foe = (s: Side): Side => (s === "p1" ? "p2" : "p1");

const activeMon = (st: BState, side: Side) => { const k = st.active[side]; return k ? st.mons[side][k] : null; };
function hpPct(state: BState, side: Side) {
  const k = state.active[side];
  const m = k ? state.mons[side][k] : null;
  return m && m.maxhp ? (m.hp / m.maxhp) * 100 : 0;
}
const effectOf = (tags: string[]) => toId((tags.find((t) => t.startsWith("[from]")) ?? "").replace(/^\[from\]\s*(item:|ability:|move:)?/, ""));

/** Efecto que corresponde a una línea (o null si no hay que animar nada). `prev` es el estado antes de aplicar la línea. */
export function fxFor(line: string, id: number, state: BState, prev: BState): Fx | null {
  if (!line.startsWith("|")) return null;
  const parts = line.slice(1).split("|");
  const [cmd, a = "", b = "", c = ""] = parts;
  const tags = parts.filter((p) => p.startsWith("["));
  switch (cmd) {
    case "move": {
      if (tags.includes("[still]") || tags.includes("[notarget]")) return null;
      const from = sideOf(a);
      const anim = tags.find((t) => t.startsWith("[anim]"));
      const move = toId(anim ? anim.slice(6) : b);
      const to = c ? sideOf(c) : foe(from);
      return { id, kind: "move", from, to, move, miss: tags.includes("[miss]"), ms: 1400 };
    }
    case "-prepare": {
      const from = sideOf(a);
      return { id, kind: "prepare", from, to: c ? sideOf(c) : foe(from), move: toId(b), ms: 900 };
    }
    case "-damage": case "-heal": {
      const side = sideOf(a);
      if (!state.active[side]) return null;
      const pct = Math.round(Math.abs(hpPct(prev, side) - hpPct(state, side)));
      const of = parts.find((p) => p.startsWith("[of]"));
      return { id, kind: cmd === "-damage" ? "hit" : "heal", side, pct, effect: effectOf(tags), from: of ? sideOf(of.slice(4)) : undefined, ms: 600 };
    }
    case "faint": { const side = sideOf(a); return { id, kind: "faint", side, dexId: activeMon(prev, side)?.dexId ?? 0, ms: 800 }; }
    case "switch": case "drag": { const side = sideOf(a); return { id, kind: "switch", side, dexId: activeMon(state, side)?.dexId ?? 0, ms: 900 }; }
    case "-status": return { id, kind: "status", side: sideOf(a), status: b, ms: 700 };
    case "cant": return { id, kind: "cant", side: sideOf(a), reason: toId(b.replace(/^(move|ability):\s*/, "")), ms: 700 };
    case "-activate": return toId(b) === "confusion" ? { id, kind: "cant", side: sideOf(a), reason: "confused", ms: 700 } : null;
    case "-boost": case "-unboost": return Number(c) ? { id, kind: "boost", side: sideOf(a), up: cmd === "-boost", ms: 500 } : null;
    case "-crit": return { id, kind: "shake", ms: 250 };
    case "-supereffective": return { id, kind: "shake", eff: "super", ms: 250 };
    case "-resisted": return { id, kind: "eff", eff: "resist", ms: 200 };
    case "-immune": return { id, kind: "eff", eff: "immune", ms: 300 };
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
