// Poke KBT · src/lib/battle/fx.ts
// Efectos visuales del combate: qué animación toca para cada línea del protocolo de Showdown
// y cuánto dura. Todo se dibuja con CSS y SVG propios (sin imágenes de los juegos).
import { SD, toId } from "@/lib/teams";
import type { BState, Side } from "./protocol";

export type MoveCat = "fisico" | "especial" | "estado";
export type Fx =
  | { id: number; kind: "move"; from: Side; to: Side; self: boolean; type: string; cat: MoveCat; ms: number }
  | { id: number; kind: "hit" | "heal" | "faint" | "switch"; side: Side; indirect?: boolean; ms: number }
  | { id: number; kind: "status"; side: Side; status: string; ms: number }
  | { id: number; kind: "boost"; side: Side; up: boolean; ms: number }
  | { id: number; kind: "shake" | "pause"; ms: number };

// Partículas de cada tipo (emoji) para la explosión del impacto
export const TYPE_PARTICLE: Record<string, string> = {
  normal: "✦", fire: "🔥", water: "💧", electric: "⚡", grass: "🍃", ice: "❄️", fighting: "💥", poison: "🟣", ground: "🟤",
  flying: "🪶", psychic: "🔮", bug: "🐛", rock: "🪨", ghost: "👻", dragon: "🐉", dark: "🌑", steel: "⚙️", fairy: "✨", stellar: "⭐",
};
export const STATUS_PARTICLE: Record<string, string> = { brn: "🔥", par: "⚡", slp: "💤", frz: "❄️", psn: "🟣", tox: "☠️" };

const sideOf = (ident: string): Side => (ident.trim().startsWith("p2") ? "p2" : "p1");

/** Efecto que corresponde a una línea (o null si no hay que animar nada). */
export function fxFor(line: string, id: number, state: BState): Fx | null {
  if (!line.startsWith("|")) return null;
  const parts = line.slice(1).split("|");
  const [cmd, a = "", b = "", c = ""] = parts;
  const tags = parts.filter((p) => p.startsWith("["));
  switch (cmd) {
    case "move": {
      const from = sideOf(a);
      const move = SD.moves[toId(b)];
      const type = move?.[2] ?? "normal";
      const cat = (move?.[3] ?? "estado") as MoveCat;
      const self = !c || sideOf(c) === from || tags.includes("[still]") && !c;
      if (tags.includes("[miss]")) return { id, kind: "move", from, to: from === "p1" ? "p2" : "p1", self: false, type, cat, ms: 700 };
      return { id, kind: "move", from, to: self ? from : (from === "p1" ? "p2" : "p1"), self: cat === "estado" && self, type, cat, ms: cat === "estado" ? 800 : 950 };
    }
    case "-damage": {
      const side = sideOf(a);
      if (!state.active[side]) return null;
      return { id, kind: "hit", side, indirect: tags.some((t) => t.startsWith("[from]")), ms: 450 };
    }
    case "-heal": return { id, kind: "heal", side: sideOf(a), ms: 550 };
    case "faint": return { id, kind: "faint", side: sideOf(a), ms: 800 };
    case "switch": case "drag": return { id, kind: "switch", side: sideOf(a), ms: 650 };
    case "-status": return { id, kind: "status", side: sideOf(a), status: b, ms: 650 };
    case "-boost": case "-unboost": return Number(c) ? { id, kind: "boost", side: sideOf(a), up: cmd === "-boost", ms: 550 } : null;
    case "-crit": case "-supereffective": return { id, kind: "shake", ms: 300 };
    case "turn": return { id, kind: "pause", ms: 250 };
    default: return null;
  }
}

// ---- Fondos del campo: escenas dibujadas con SVG propio ----
export type Scene = { id: string; name: string };
export const SCENES: Scene[] = [
  { id: "prado", name: "Pradera" },
  { id: "playa", name: "Playa" },
  { id: "cueva", name: "Cueva" },
  { id: "nieve", name: "Montaña nevada" },
  { id: "desierto", name: "Desierto" },
  { id: "volcan", name: "Volcán" },
  { id: "bosque", name: "Bosque de noche" },
  { id: "estadio", name: "Estadio" },
];
/** Escena según una semilla (el código del combate), para que los dos jugadores vean la misma. */
export function sceneFor(seed: string): Scene {
  let h = 0;
  for (const ch of seed) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return SCENES[Math.abs(h) % SCENES.length];
}
