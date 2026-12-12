// Poke KBT · src/lib/battle/protocol.ts
// Lee los mensajes del motor de Showdown (protocolo de texto) y los convierte en estado de pantalla y registro en español.
import { abilityName, dexIdFromSd, itemName, moveName, toId } from "@/lib/teams";
import { TYPE_NAME, type TypeId } from "@/lib/pokemon";

export type Side = "p1" | "p2";
export type BMon = { key: string; name: string; species: string; dexId: number; level: number; hp: number; maxhp: number; status: string; fainted: boolean; tera: string; boosts: Record<string, number>; shiny: boolean };
export type LogLine = { text: string; kind?: "turn" | "good" | "bad" | "info" };
export type BState = {
  /** Pokémon en el campo de cada bando, por posición (a, b…). En individuales solo hay una. */
  slots: Record<Side, (string | null)[]>;
  doubles: boolean;
  mons: Record<Side, Record<string, BMon>>;
  names: Record<Side, string>;
  teamSize: Record<Side, number>;
  turn: number;
  weather: string;
  hazards: Record<Side, string[]>;
  log: LogLine[];
  winner: string | null;
  request: Request | null;
  error: string;
  preview: string[];
  /** Quien mira no juega: los textos nombran a los dos entrenadores en vez de decir «tú» y «el rival». */
  spectator?: boolean;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Request = any;

export const initialState = (spectator = false): BState => ({ spectator,
  slots: { p1: [null], p2: [null] }, doubles: false, mons: { p1: {}, p2: {} }, names: { p1: "", p2: "" }, teamSize: { p1: 6, p2: 6 },
  turn: 0, weather: "", hazards: { p1: [], p2: [] }, log: [], winner: null, request: null, error: "", preview: [],
});

const STATUS: Record<string, string> = { brn: "quemado", par: "paralizado", slp: "dormido", frz: "congelado", psn: "envenenado", tox: "gravemente envenenado" };
export const STATUS_SHORT: Record<string, string> = { brn: "QUE", par: "PAR", slp: "DOR", frz: "CON", psn: "ENV", tox: "TÓX" };
const STAT: Record<string, string> = { atk: "Ataque", def: "Defensa", spa: "Ataque Especial", spd: "Defensa Especial", spe: "Velocidad", accuracy: "Precisión", evasion: "Evasión" };
const WEATHER: Record<string, [string, string]> = {
  SunnyDay: ["¡El sol pega fuerte!", "sol"], DesolateLand: ["¡El sol es abrasador!", "sol intenso"],
  RainDance: ["¡Ha empezado a llover!", "lluvia"], PrimordialSea: ["¡Llueve a cántaros!", "diluvio"],
  Sandstorm: ["¡Se ha levantado una tormenta de arena!", "tormenta de arena"], Snow: ["¡Ha empezado a nevar!", "nieve"],
  Hail: ["¡Ha empezado a granizar!", "granizo"], DeltaStream: ["¡Sopla un viento misterioso!", "turbulencias"],
};
const HAZARD: Record<string, string> = { stealthrock: "Trampa Rocas", spikes: "Púas", toxicspikes: "Púas Tóxicas", stickyweb: "Red Viscosa", reflect: "Reflejo", lightscreen: "Pantalla de Luz", auroraveil: "Velo Aurora", tailwind: "Viento Afín" };

function parseIdent(id: string): { side: Side; name: string; pos: number } {
  const m = /^(p[12])([a-z])?: ?(.*)$/.exec(id.trim());
  return { side: (m?.[1] ?? "p1") as Side, name: m?.[3] ?? id, pos: m?.[2] ? m[2].charCodeAt(0) - 97 : 0 };
}
/** Posición (0 = a, 1 = b…) de un identificador como "p1b: Pikachu". */
export const posOf = (id: string) => parseIdent(id).pos;
/** Pokémon que hay ahora en el campo de un bando (puede incluir debilitados que aún no se han sustituido). */
export const activeMons = (st: BState, side: Side): (BMon | null)[] => st.slots[side].map((k) => (k ? st.mons[side][k] ?? null : null));
function parseCondition(c: string) {
  const [hpPart, status = ""] = c.trim().split(" ");
  if (hpPart === "0" || status === "fnt") return { hp: 0, maxhp: 100, status: "", fainted: true };
  const [hp, max] = hpPart.split("/").map(Number);
  return { hp: hp || 0, maxhp: max || 100, status, fainted: false };
}
/** "[from] item: Life Orb" → "Vidasfera" */
function fromText(s?: string) {
  if (!s) return "";
  const v = s.replace(/^\[from\]\s*/, "");
  if (v.startsWith("item:")) return itemName(toId(v.slice(5)));
  if (v.startsWith("ability:")) return abilityName(toId(v.slice(8)));
  if (v.startsWith("move:")) return moveName(toId(v.slice(5)));
  const id = toId(v);
  return { psn: "el veneno", tox: "el veneno", brn: "la quemadura", stealthrock: "Trampa Rocas", spikes: "las Púas", sandstorm: "la tormenta de arena", hail: "el granizo", recoil: "el retroceso", confusion: "la confusión", leechseed: "Drenadoras" }[id] ?? (HAZARD[id] ?? moveName(id));
}

export function reduce(state: BState, chunk: string): BState {
  const s: BState = { ...state, mons: { p1: { ...state.mons.p1 }, p2: { ...state.mons.p2 } }, log: [...state.log], slots: { p1: [...state.slots.p1], p2: [...state.slots.p2] }, hazards: { p1: [...state.hazards.p1], p2: [...state.hazards.p2] } };
  const add = (text: string, kind?: LogLine["kind"]) => s.log.push({ text, kind });
  const sideText = (side: Side) => (s.spectator ? `el lado de ${s.names[side] || side}` : side === "p1" ? "tu lado" : "el lado rival");
  const who = (ident: string) => {
    const { side, name } = parseIdent(ident);
    if (s.spectator) return s.names[side] ? `${name} (${s.names[side]})` : name;
    return side === "p1" ? name : `el ${name} rival`;
  };
  const de = (ident: string) => { const w = who(ident); return w.startsWith("el ") ? `del ${w.slice(3)}` : `de ${w}`; };
  const al = (ident: string) => { const w = who(ident); return w.startsWith("el ") ? `al ${w.slice(3)}` : `a ${w}`; };
  const Who = (ident: string) => { const w = who(ident); return w.charAt(0).toUpperCase() + w.slice(1); };
  const mon = (ident: string): BMon | undefined => { const { side, name } = parseIdent(ident); return s.mons[side][name]; };
  const setMon = (ident: string, patch: Partial<BMon>) => {
    const { side, name } = parseIdent(ident);
    const cur = s.mons[side][name];
    if (cur) s.mons[side][name] = { ...cur, ...patch };
  };

  for (const line of chunk.split("\n")) {
    if (!line.startsWith("|")) continue;
    const parts = line.slice(1).split("|");
    const [cmd, a = "", b = "", c = ""] = parts;
    const tags = parts.filter((p) => p.startsWith("["));
    const from = tags.find((t) => t.startsWith("[from]"));
    switch (cmd) {
      case "request": {
        s.request = a ? JSON.parse(a) : null;
        s.error = "";
        break;
      }
      case "error": s.error = a.replace(/^\[[^\]]+\]\s*/, ""); break;
      case "player": if (a === "p1" || a === "p2") s.names[a] = b; break;
      case "poke": if (a === "p2") s.preview = [...s.preview, b.split(", ")[0]]; break;
      case "teampreview": add("Vista previa de los equipos: elige quién sale primero.", "info"); break;
      case "gametype": s.doubles = a === "doubles"; if (s.doubles) s.slots = { p1: [null, null], p2: [null, null] }; break;
      case "swap": {
        const { side, pos } = parseIdent(a); const to = Number(b);
        if (Number.isInteger(to) && to !== pos && to >= 0 && to < s.slots[side].length) { const sl = s.slots[side]; [sl[pos], sl[to]] = [sl[to], sl[pos]]; add("¡Dos Pokémon han intercambiado sus posiciones!"); }
        break;
      }
      case "teamsize": if (a === "p1" || a === "p2") s.teamSize[a] = Number(b) || 6; break;
      case "turn": s.turn = Number(a); add(`Turno ${a}`, "turn"); break;
      case "switch": case "drag": case "replace": {
        const { side, name, pos } = parseIdent(a);
        const [species, ...det] = b.split(", ");
        const level = Number(det.find((d) => /^L\d+$/.test(d))?.slice(1) ?? 100);
        const cond = parseCondition(c);
        const prev = s.mons[side][name];
        s.mons[side][name] = { key: name, name, species, dexId: dexIdFromSd(species), level, hp: cond.hp, maxhp: cond.maxhp, status: cond.status, fainted: cond.fainted, tera: prev?.tera ?? "", boosts: {}, shiny: det.includes("shiny") };
        const old = s.slots[side][pos];
        if (old && old !== name && s.mons[side][old]) s.mons[side][old] = { ...s.mons[side][old], boosts: {} };
        while (s.slots[side].length <= pos) s.slots[side].push(null);
        s.slots[side][pos] = name;
        if (cmd === "drag") add(`¡${Who(a)} ha sido arrastrado al combate!`);
        else if (cmd === "switch") add(side === "p1" && !s.spectator ? `¡Adelante, ${name}!` : `${s.names[side] || "El rival"} saca a ${name}.`);
        break;
      }
      case "detailschange": { const [species] = b.split(", "); setMon(a, { species, dexId: dexIdFromSd(species) }); break; }
      case "move": {
        add(`${Who(a)} usó ${moveName(toId(b))}.`);
        break;
      }
      case "-damage": case "-heal": case "-sethp": {
        const m = mon(a);
        const cond = parseCondition(b);
        if (m) {
          const before = Math.round((m.hp / m.maxhp) * 100);
          const after = Math.round((cond.hp / cond.maxhp) * 100);
          setMon(a, { hp: cond.hp, maxhp: cond.maxhp, status: cond.fainted ? "" : cond.status, fainted: cond.fainted });
          const diff = Math.abs(before - after);
          if (cmd === "-damage" && diff > 0) add(`${Who(a)} perdió un ${diff} % de vida${from ? ` por ${fromText(from)}` : ""}.`, a.startsWith("p1") ? "bad" : "good");
          else if (cmd === "-heal") add(`${Who(a)} recuperó vida${from ? ` gracias a ${fromText(from)}` : ""}.`, a.startsWith("p1") ? "good" : "bad");
        }
        break;
      }
      case "faint": setMon(a, { hp: 0, fainted: true, status: "" }); add(`¡${Who(a)} se ha debilitado!`, a.startsWith("p1") ? "bad" : "good"); break;
      case "-supereffective": add("¡Es muy eficaz!"); break;
      case "-resisted": add("No es muy eficaz…"); break;
      case "-immune": add(`No afecta ${al(a)}…`); break;
      case "-crit": add("¡Un golpe crítico!"); break;
      case "-miss": add(`¡${Who(a)} ha fallado!`); break;
      case "-fail": add("¡Pero ha fallado!"); break;
      case "-status": setMon(a, { status: b }); add(`¡${Who(a)} está ${STATUS[b] ?? b}!`); break;
      case "-curestatus": setMon(a, { status: "" }); add(`${Who(a)} ya no está ${STATUS[b] ?? "afectado"}.`); break;
      case "-boost": case "-unboost": {
        const m = mon(a); const n = Number(c) || 0;
        if (m) setMon(a, { boosts: { ...m.boosts, [b]: Math.max(-6, Math.min(6, (m.boosts[b] ?? 0) + (cmd === "-boost" ? n : -n))) } });
        if (n) add(`${cmd === "-boost" ? "¡Sube" : "¡Baja"}${n > 1 ? " mucho" : ""} ${STAT[b] === "Precisión" || STAT[b] === "Evasión" || STAT[b] === "Velocidad" || STAT[b] === "Defensa" || STAT[b] === "Defensa Especial" ? "la" : "el"} ${STAT[b] ?? b} ${de(a)}!`);
        break;
      }
      case "-clearallboost": for (const side of ["p1", "p2"] as Side[]) for (const k of Object.keys(s.mons[side])) s.mons[side][k] = { ...s.mons[side][k], boosts: {} }; add("Se han anulado todos los cambios de características."); break;
      case "-terastallize": setMon(a, { tera: toId(b) }); add(`¡${Who(a)} se ha teracristalizado al tipo ${TYPE_NAME[toId(b) as TypeId] ?? (toId(b) === "stellar" ? "Astral" : b)}!`, "info"); break;
      case "-weather": {
        if (a === "none") { if (s.weather) add("El tiempo vuelve a la normalidad."); s.weather = ""; }
        else if (!tags.includes("[upkeep]")) { add(WEATHER[a]?.[0] ?? a); s.weather = WEATHER[a]?.[1] ?? a; }
        break;
      }
      case "-sidestart": {
        const side = a.slice(0, 2) as Side; const id = toId(b.replace(/^move: /, ""));
        if (!s.hazards[side].includes(id)) s.hazards[side].push(id);
        add(`${HAZARD[id] ?? moveName(id)} en ${sideText(side)}.`);
        break;
      }
      case "-sideend": { const side = a.slice(0, 2) as Side; const id = toId(b.replace(/^move: /, "")); s.hazards[side] = s.hazards[side].filter((h) => h !== id); add(`${HAZARD[id] ?? moveName(id)} ha desaparecido de ${sideText(side)}.`); break; }
      case "cant": {
        const r = toId(b);
        const why = { par: "está paralizado y no se puede mover", slp: "está dormido", frz: "está congelado", flinch: "se ha amedrentado", recharge: "tiene que recargar" }[r] ?? "no puede moverse";
        add(`¡${Who(a)} ${why}!`);
        break;
      }
      case "-ability": add(`${abilityName(toId(b))} ${de(a)}.`, "info"); break;
      case "-enditem": add(from?.includes("Knock Off") || tags.some((t) => t.includes("Knock Off")) ? `¡${Who(a)} ha perdido su ${itemName(toId(b))}!` : `${Who(a)} ha usado su ${itemName(toId(b))}.`); break;
      case "-item": add(`${Who(a)} tiene ${itemName(toId(b))}.`); break;
      case "-start": {
        const id = toId(b.replace(/^move: /, ""));
        if (id === "confusion") add(`¡${Who(a)} está confuso!`);
        else if (id === "substitute") add(`¡${Who(a)} ha creado un sustituto!`);
        else if (id === "leechseed") add(`¡${Who(a)} ha sido infectado por Drenadoras!`);
        break;
      }
      case "-activate": if (toId(b).includes("protect")) add(`¡${Who(a)} se ha protegido!`); break;
      case "win": s.winner = a; s.request = null; add(`¡${a} gana el combate!`, "turn"); break;
      case "tie": s.winner = ""; s.request = null; add("¡Empate!", "turn"); break;
    }
  }
  return s;
}

/** Cambia p1 por p2 en el protocolo, para que el jugador 2 se vea siempre abajo (como "p1"). */
export function swapSides(text: string): string {
  const sw = (n: string) => (n === "1" ? "2" : "1");
  return text.split("\n").map((line) => {
    if (!line.startsWith("|") || line.startsWith("|request|")) return line;
    return line.split("|").map((f) => f.replace(/^p([12])(?=[a-d]?:|$)/, (_, n) => `p${sw(n)}`).replace(/\[of\] p([12])/, (_, n) => `[of] p${sw(n)}`)).join("|");
  }).join("\n");
}
