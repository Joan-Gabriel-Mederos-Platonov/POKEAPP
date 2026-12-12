// Poke KBT · src/lib/battle/protocol.ts
// Lee los mensajes del motor de Showdown (protocolo de texto) y los convierte en estado de pantalla y registro en español.
import { abilityName, dexIdFromSd, itemName, moveName, toId } from "@/lib/teams";
import { TYPE_NAME, type TypeId } from "@/lib/pokemon";
import { ABILITY_TEXT, CANT_TEXT, CONFUSED_HIT, END_TEXT, FIELD_LABEL, MAX_LAYERS, SIDE_LABEL, START_TEXT, STAT_ES, TERRAIN_NAME, statArt, VOLATILE_LABEL } from "./protocol-text";

export type Side = "p1" | "p2";
export type BMon = { key: string; name: string; species: string; dexId: number; level: number; hp: number; maxhp: number; status: string; fainted: boolean; tera: string; boosts: Record<string, number>; shiny: boolean;
  /** Objeto conocido ("" = no se sabe; "-" = ya no lo tiene), habilidad conocida, movimientos vistos y estados pasajeros. */
  item: string; ability: string; moves: string[]; vol: string[]; types: string[]; lastMove: string };
export type LogLine = { text: string; kind?: "turn" | "good" | "bad" | "info" | "move" | "minor" | "effect" | "win"; turn?: number };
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
  /** Capas de cada condición de lado (Púas ×3…) y turno en que empezó cada cosa (para mostrar «2/5»). */
  layers: Record<Side, Record<string, number>>;
  terrain: string;
  /** Condiciones de todo el campo (Espacio Raro, Gravedad…). */
  pseudo: string[];
  since: Record<string, number>;
  /** Veces que ha cambiado el turno de clima/terreno por habilidad u objeto (Roca Lisa…) no se sabe: solo se cuenta desde que empezó. */
  format: string;
  rules: string[];
  /** Cuántos turnos lleva sin pasar nada (para empates por inactividad). */
  inactive: string;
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
  turn: 0, weather: "", hazards: { p1: [], p2: [] }, layers: { p1: {}, p2: {} }, terrain: "", pseudo: [], since: {}, format: "", rules: [], inactive: "", log: [], winner: null, request: null, error: "", preview: [],
});

const STATUS: Record<string, string> = { brn: "quemado", par: "paralizado", slp: "dormido", frz: "congelado", psn: "envenenado", tox: "gravemente envenenado" };
export const STATUS_SHORT: Record<string, string> = { brn: "QUE", par: "PAR", slp: "DOR", frz: "CON", psn: "ENV", tox: "TÓX" };
const WEATHER: Record<string, [string, string]> = {
  SunnyDay: ["¡El sol pega fuerte!", "sol"], DesolateLand: ["¡El sol es abrasador!", "sol intenso"],
  RainDance: ["¡Ha empezado a llover!", "lluvia"], PrimordialSea: ["¡Llueve a cántaros!", "diluvio"],
  Sandstorm: ["¡Se ha levantado una tormenta de arena!", "tormenta de arena"], Snow: ["¡Ha empezado a nevar!", "nieve"],
  Hail: ["¡Ha empezado a granizar!", "granizo"], DeltaStream: ["¡Sopla un viento misterioso!", "turbulencias"],
};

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
  return { psn: "el veneno", tox: "el veneno", brn: "la quemadura", stealthrock: "Trampa Rocas", spikes: "las Púas", sandstorm: "la tormenta de arena", hail: "el granizo", recoil: "el retroceso", confusion: "la confusión", leechseed: "Drenadoras" }[id] ?? (SIDE_LABEL[id] ?? moveName(id));
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const clean = (s: string) => toId(s.replace(/^(move|ability|item|condition|Move|Ability|Item):\s*/, ""));
const blankMon = (name: string, species: string, level: number, cond: ReturnType<typeof parseCondition>, shiny: boolean): BMon => ({ key: name, name, species, dexId: dexIdFromSd(species), level, hp: cond.hp, maxhp: cond.maxhp, status: cond.status, fainted: cond.fainted, tera: "", boosts: {}, shiny, item: "", ability: "", moves: [], vol: [], types: [], lastMove: "" });
const WEATHER_END = "El tiempo vuelve a la normalidad.";

export function reduce(state: BState, chunk: string): BState {
  const s: BState = {
    ...state, mons: { p1: { ...state.mons.p1 }, p2: { ...state.mons.p2 } }, log: [...state.log], slots: { p1: [...state.slots.p1], p2: [...state.slots.p2] },
    hazards: { p1: [...state.hazards.p1], p2: [...state.hazards.p2] }, layers: { p1: { ...state.layers.p1 }, p2: { ...state.layers.p2 } },
    pseudo: [...state.pseudo], since: { ...state.since }, rules: [...state.rules],
  };
  const add = (text: string, kind?: LogLine["kind"]) => { if (text) s.log.push({ text, kind, turn: s.turn }); };
  const sideText = (side: Side) => (s.spectator ? `el lado de ${s.names[side] || side}` : side === "p1" ? "tu lado" : "el lado rival");
  const who = (ident: string) => {
    const { side, name } = parseIdent(ident);
    if (s.spectator) return s.names[side] ? `${name} (${s.names[side]})` : name;
    return side === "p1" ? name : `el ${name} rival`;
  };
  const de = (ident: string) => { const w = who(ident); return w.startsWith("el ") ? `del ${w.slice(3)}` : `de ${w}`; };
  const al = (ident: string) => { const w = who(ident); return w.startsWith("el ") ? `al ${w.slice(3)}` : `a ${w}`; };
  const Who = (ident: string) => cap(who(ident));
  /** Rellena {n} {de} {m} de una plantilla. */
  const fill = (tpl: string, ident: string, m = "") => cap(tpl.replace(/\{n\}/g, who(ident)).replace(/\{de\}/g, de(ident)).replace(/\{m\}/g, m));
  const mon = (ident: string): BMon | undefined => { const { side, name } = parseIdent(ident); return s.mons[side][name]; };
  const setMon = (ident: string, patch: Partial<BMon>) => {
    const { side, name } = parseIdent(ident);
    const cur = s.mons[side][name];
    if (cur) s.mons[side][name] = { ...cur, ...patch };
  };
  const addVol = (ident: string, v: string) => { const m = mon(ident); if (m && v && !m.vol.includes(v)) setMon(ident, { vol: [...m.vol, v] }); };
  const delVol = (ident: string, v: string) => { const m = mon(ident); if (m) setMon(ident, { vol: m.vol.filter((x) => x !== v) }); };
  const setBoosts = (ident: string, f: (b: Record<string, number>) => Record<string, number>) => { const m = mon(ident); if (m) setMon(ident, { boosts: f({ ...m.boosts }) }); };
  const learn = (ident: string, id: string) => { const m = mon(ident); if (m && id && !m.moves.includes(id)) setMon(ident, { moves: [...m.moves, id] }); };
  const good = (ident: string, positive: boolean): LogLine["kind"] => (ident.startsWith("p1") === positive ? "good" : "bad");
  const sideOfArg = (a: string): Side => (a.trim().startsWith("p2") ? "p2" : "p1");
  const nameOf = (v: string) => { const id = clean(v); return abilityName(id) !== id ? abilityName(id) : itemName(id) !== id ? itemName(id) : moveName(id); };
  const ofIdent = (parts: string[]) => { const t = parts.find((p) => p.startsWith("[of] ")); return t ? t.slice(5) : ""; };

  for (const line of chunk.split("\n")) {
    if (!line.startsWith("|")) continue;
    const parts = line.slice(1).split("|");
    const [cmd, a = "", b = "", c = ""] = parts;
    const tags = parts.filter((p) => p.startsWith("["));
    const from = tags.find((t) => t.startsWith("[from]"));
    const fromId = from ? clean(from.replace(/^\[from\]\s*/, "")) : "";
    const of = ofIdent(parts);
    const silent = tags.includes("[silent]");
    switch (cmd) {
      case "request": s.request = a ? JSON.parse(a) : null; s.error = ""; break;
      case "error": s.error = a.replace(/^\[[^\]]+\]\s*/, ""); break;
      case "player": if (a === "p1" || a === "p2") s.names[a] = b; break;
      case "poke": if (a === "p2") s.preview = [...s.preview, b.split(", ")[0]]; break;
      case "teampreview": add("Vista previa de los equipos: elige quién sale primero.", "info"); break;
      case "tier": s.format = a; add(`Formato: ${a}`, "minor"); break;
      case "rule": if (a) { s.rules.push(a); add(`${a.split(": ")[0]}${a.includes(": ") ? ` — ${a.split(": ").slice(1).join(": ")}` : ""}`, "minor"); } break;
      case "gen": case "gametype": case "clearpoke": case "start": case "t:": case "upkeep": case "j": case "l": case "n": case "c": case "c:": case "raw": case "html": case "uhtml": case "uhtmlchange": case "-anim": case "-hint": case "-waiting": case "-combine": break;
      case "inactive": case "inactiveoff": s.inactive = a; add(a, "minor"); break;
      case "message": case "-message": add(a, "minor"); break;
    }
    switch (cmd) {
      case "gametype": s.doubles = a === "doubles"; if (s.doubles) s.slots = { p1: [null, null], p2: [null, null] }; break;
      case "swap": {
        const { side, pos } = parseIdent(a); const to = Number(b);
        if (Number.isInteger(to) && to !== pos && to >= 0 && to < s.slots[side].length) { const sl = s.slots[side]; [sl[pos], sl[to]] = [sl[to], sl[pos]]; add("¡Dos Pokémon han intercambiado sus posiciones!", "minor"); }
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
        const nm = blankMon(name, species, level, cond, det.includes("shiny"));
        // Lo que ya se sabía de él sigue valiendo al volver (objeto, habilidad, movimientos, Tera)
        if (prev) { nm.item = prev.item; nm.ability = prev.ability; nm.moves = prev.moves; nm.tera = prev.tera; if (cmd === "replace") { nm.vol = prev.vol; nm.boosts = prev.boosts; } }
        s.mons[side][name] = nm;
        const old = s.slots[side][pos];
        if (old && old !== name && s.mons[side][old]) s.mons[side][old] = { ...s.mons[side][old], boosts: {}, vol: [] };
        while (s.slots[side].length <= pos) s.slots[side].push(null);
        s.slots[side][pos] = name;
        if (cmd === "drag") add(`¡${Who(a)} ha sido arrastrado al combate!`, "effect");
        else if (cmd === "switch") add(side === "p1" && !s.spectator ? `¡Adelante, ${name}!` : `${s.names[side] || "El rival"} saca a ${name}.`, "move");
        else add(`¡${name} era en realidad ${species}!`, "effect");
        break;
      }
      case "detailschange": case "-formechange": {
        const [species] = b.split(", ");
        setMon(a, { species, dexId: dexIdFromSd(species) });
        if (cmd === "-formechange" && !silent) add(`¡${Who(a)} ha cambiado a ${species}!`, "effect");
        break;
      }
      case "-transform": { const t = mon(b); setMon(a, { species: t?.species ?? "", dexId: t?.dexId ?? mon(a)?.dexId ?? 0 }); add(`¡${Who(a)} se ha transformado en ${t?.name ?? b}!`, "effect"); break; }
      case "-mega": add(`¡${Who(a)} ha megaevolucionado!`, "info"); break;
      case "-primal": add(`¡${Who(a)} ha sufrido una regresión primigenia!`, "info"); break;
      case "-burst": add(`¡${Who(a)} ha desatado su poder máximo!`, "info"); break;
      case "-zpower": add(`¡${Who(a)} libera todo su Poder Z!`, "info"); break;
      case "-zbroken": add(`¡El Poder Z rompe la protección ${de(a)}!`, "effect"); break;
      case "move": {
        const id = toId(b);
        learn(a, id); setMon(a, { lastMove: id });
        const extra = tags.includes("[miss]") ? "" : tags.some((t) => t.startsWith("[from]")) && fromId === "lockedmove" ? " (sigue)" : "";
        add(`${Who(a)} usó ${moveName(id)}.${extra}`, "move");
        if (tags.includes("[notarget]")) add("¡Pero no había objetivo!", "minor");
        break;
      }
      case "-prepare": add(`¡${Who(a)} se prepara: ${moveName(toId(b))}!`, "effect"); break;
      case "-mustrecharge": addVol(a, "mustrecharge"); break;
      case "-hitcount": add(`¡Golpeó ${b} ${Number(b) === 1 ? "vez" : "veces"}!`, "minor"); break;
      case "-damage": case "-heal": case "-sethp": {
        const m = mon(a);
        const cond = parseCondition(b);
        if (m) {
          const before = Math.round((m.hp / m.maxhp) * 100);
          const after = Math.round((cond.hp / cond.maxhp) * 100);
          setMon(a, { hp: cond.hp, maxhp: cond.maxhp, status: cond.fainted ? "" : cond.status, fainted: cond.fainted });
          const diff = Math.abs(before - after);
          if (cmd === "-damage" && diff > 0) {
            const by = from ? (of && of !== a ? `${nameOf(fromId)} ${de(of)}` : fromText(from)) : "";
            add(`${Who(a)} perdió un ${diff} % de vida${by ? ` por ${by}` : ""}.`, good(a, false));
          } else if (cmd === "-heal" && diff > 0) {
            const by = from ? (of && of !== a ? `${nameOf(fromId)} ${de(of)}` : fromText(from)) : "";
            add(`${Who(a)} recuperó un ${diff} % de vida${by ? ` gracias a ${by}` : ""}.`, good(a, true));
          }
        }
        break;
      }
      case "faint": setMon(a, { hp: 0, fainted: true, status: "", vol: [], boosts: {} }); add(`¡${Who(a)} se ha debilitado!`, good(a, false)); break;
      case "-supereffective": add("¡Es muy eficaz!", "effect"); break;
      case "-resisted": add("No es muy eficaz…", "effect"); break;
      case "-immune": add(from ? `No afecta ${al(a)} (${nameOf(fromId)})…` : `No afecta ${al(a)}…`, "effect"); break;
      case "-crit": add("¡Un golpe crítico!", "effect"); break;
      case "-miss": add(b ? `¡${Who(b)} ha esquivado el ataque!` : `¡El ataque ${de(a)} ha fallado!`, "effect"); break;
      case "-fail": if (!silent) { const why = clean(b); const txt: Record<string, string> = { unboost: `¡Las estadísticas ${de(a)} no pueden bajar!`, heal: "¡Pero su vida ya está al máximo!", slp: `¡${Who(a)} no puede dormirse!`, par: `¡${Who(a)} no puede ser paralizado!`, brn: `¡${Who(a)} no puede ser quemado!`, psn: `¡${Who(a)} no puede ser envenenado!`, tox: `¡${Who(a)} no puede ser envenenado!`, frz: `¡${Who(a)} no puede ser congelado!` }; add(txt[why] ?? "¡Pero ha fallado!", "effect"); } break;
      case "-block": add(`¡${nameOf(b)} ${de(a)} ha bloqueado el efecto!`, "effect"); break;
      case "-notarget": add("¡Pero no había objetivo!", "effect"); break;
      case "-ohko": add("¡Es un golpe KO!", "effect"); break;
      case "-status": {
        setMon(a, { status: b });
        const txt: Record<string, string> = { brn: "¡{n} se ha quemado!", par: "¡{n} está paralizado! Quizá no se pueda mover.", slp: "¡{n} se ha dormido!", frz: "¡{n} se ha congelado!", psn: "¡{n} ha sido envenenado!", tox: "¡{n} ha sido gravemente envenenado!" };
        add(fill(txt[b] ?? `¡{n} está ${b}!`, a) + (from && of && fromId ? ` (${nameOf(fromId)} ${de(of)})` : from && fromId && !["psn","tox","brn"].includes(fromId) ? ` (${nameOf(fromId)})` : ""), good(a, false));
        break;
      }
      case "-curestatus": { setMon(a, { status: "" }); if (!silent) add(`${Who(a)} se ha curado ${b === "slp" ? "del sueño" : b === "frz" ? "de la congelación" : b === "par" ? "de la parálisis" : b === "brn" ? "de la quemadura" : "del envenenamiento"}${from ? ` gracias a ${nameOf(fromId)}` : ""}.`, good(a, true)); break; }
      case "-cureteam": { const side = sideOfArg(a); for (const k of Object.keys(s.mons[side])) s.mons[side][k] = { ...s.mons[side][k], status: "" }; add(`¡Se han curado los estados de todo el equipo ${side === "p1" ? (s.spectator ? `de ${s.names.p1}` : "propio") : (s.spectator ? `de ${s.names.p2}` : "rival")}!`, "effect"); break; }
      case "-boost": case "-unboost": {
        const n = Number(c) || 0;
        const inc = cmd === "-boost";
        if (n) setBoosts(a, (bo) => ({ ...bo, [b]: Math.max(-6, Math.min(6, (bo[b] ?? 0) + (inc ? n : -n))) }));
        if (!silent) {
          const stat = STAT_ES[b] ?? b;
          if (n) add(`¡${cap(statArt(b))} ${stat} ${de(a)} ha ${inc ? "subido" : "bajado"}${n === 2 ? " mucho" : n >= 3 ? " muchísimo" : ""}!${from && fromId && of ? ` (${nameOf(fromId)} ${de(of)})` : from && fromId ? ` (${nameOf(fromId)})` : ""}`, good(a, inc));
          else add(`¡${cap(statArt(b))} ${stat} ${de(a)} no puede ${inc ? "subir" : "bajar"} más!`, "minor");
        }
        break;
      }
      case "-setboost": setBoosts(a, (bo) => ({ ...bo, [b]: Number(c) || 0 })); add(`¡${Who(a)} ha fijado su ${STAT_ES[b] ?? b} en ${Number(c) > 0 ? "+" : ""}${c}!`, "effect"); break;
      case "-swapboost": { const x = mon(a), y = mon(b); if (x && y) { const xb = x.boosts; setMon(a, { boosts: { ...y.boosts } }); setMon(b, { boosts: { ...xb } }); } add(`¡${Who(a)} ha intercambiado sus cambios de estadísticas con ${who(b)}!`, "effect"); break; }
      case "-copyboost": { const y = mon(b); if (y) setMon(a, { boosts: { ...y.boosts } }); add(`¡${Who(a)} ha copiado los cambios de estadísticas ${de(b)}!`, "effect"); break; }
      case "-invertboost": setBoosts(a, (bo) => Object.fromEntries(Object.entries(bo).map(([k, v]) => [k, -v]))); add(`¡Se han invertido los cambios de estadísticas ${de(a)}!`, "effect"); break;
      case "-clearboost": setBoosts(a, () => ({})); add(`Se han anulado los cambios de estadísticas ${de(a)}.`, "effect"); break;
      case "-clearpositiveboost": setBoosts(a, (bo) => Object.fromEntries(Object.entries(bo).filter(([, v]) => v < 0))); add(`¡Se han anulado las mejoras ${de(a)}!`, "effect"); break;
      case "-clearnegativeboost": setBoosts(a, (bo) => Object.fromEntries(Object.entries(bo).filter(([, v]) => v > 0))); add(`¡Se han anulado los cambios negativos ${de(a)}!`, "effect"); break;
      case "-clearallboost": for (const side of ["p1", "p2"] as Side[]) for (const k of Object.keys(s.mons[side])) s.mons[side][k] = { ...s.mons[side][k], boosts: {} }; add("Se han anulado todos los cambios de características.", "effect"); break;
      case "-terastallize": setMon(a, { tera: toId(b), types: [toId(b)] }); add(`¡${Who(a)} se ha teracristalizado al tipo ${TYPE_NAME[toId(b) as TypeId] ?? (toId(b) === "stellar" ? "Astral" : b)}!`, "info"); break;
      case "-weather": {
        if (a === "none") { if (s.weather) add(WEATHER_END, "effect"); s.weather = ""; delete s.since.weather; }
        else if (tags.includes("[upkeep]")) { const w = WEATHER[a]; if (w) add(`${cap(w[1])} continúa.`, "minor"); }
        else { add(WEATHER[a]?.[0] ?? a, "effect"); s.weather = WEATHER[a]?.[1] ?? a; s.since.weather = s.turn; }
        break;
      }
      case "-fieldstart": {
        const id = clean(b);
        if (TERRAIN_NAME[id]) { s.terrain = id; s.since.terrain = s.turn; add(`¡Se ha creado ${TERRAIN_NAME[id].replace("Campo", "un campo")}!`, "effect"); }
        else { if (!s.pseudo.includes(id)) s.pseudo.push(id); s.since[`f:${id}`] = s.turn; add(`¡${FIELD_LABEL[id] ?? moveName(id)} ha empezado!`, "effect"); }
        break;
      }
      case "-fieldend": {
        const id = clean(b);
        if (TERRAIN_NAME[id]) { s.terrain = ""; delete s.since.terrain; add(`El ${TERRAIN_NAME[id]} ha desaparecido.`, "effect"); }
        else { s.pseudo = s.pseudo.filter((x) => x !== id); delete s.since[`f:${id}`]; add(`${FIELD_LABEL[id] ?? moveName(id)} ha terminado.`, "effect"); }
        break;
      }
      case "-fieldactivate": add(`¡${nameOf(a)} se ha activado!`, "effect"); break;
      case "-sidestart": {
        const side = sideOfArg(a); const id = clean(b);
        if (!s.hazards[side].includes(id)) s.hazards[side].push(id);
        const layers = Math.min(MAX_LAYERS[id] ?? 1, (s.layers[side][id] ?? 0) + 1);
        s.layers[side][id] = layers; s.since[`${side}:${id}`] = s.turn;
        add(`${SIDE_LABEL[id] ?? moveName(id)} en ${sideText(side)}${layers > 1 ? ` (capa ${layers})` : ""}.`, "effect");
        break;
      }
      case "-sideend": { const side = sideOfArg(a); const id = clean(b); s.hazards[side] = s.hazards[side].filter((h) => h !== id); delete s.layers[side][id]; delete s.since[`${side}:${id}`]; add(`${SIDE_LABEL[id] ?? moveName(id)} ha desaparecido de ${sideText(side)}.`, "effect"); break; }
      case "-swapsideconditions": { [s.hazards.p1, s.hazards.p2] = [s.hazards.p2, s.hazards.p1]; [s.layers.p1, s.layers.p2] = [s.layers.p2, s.layers.p1]; add("¡Los dos bandos han intercambiado sus condiciones de campo!", "effect"); break; }
      case "cant": {
        const r = clean(b);
        const mv = parts[3] ? moveName(clean(parts[3])) : "";
        const tpl = CANT_TEXT[r] ?? CANT_TEXT.unknown;
        if (r === "confusion") break;
        add(fill(tpl || CANT_TEXT.unknown, a, mv || moveName(r)), good(a, false));
        break;
      }
      case "-ability": {
        const id = clean(b);
        setMon(a, { ability: id });
        if (silent) break;
        if (from && fromId === "trace") add(`¡${Who(a)} ha copiado ${abilityName(clean(b))} ${of ? de(of) : ""}!`, "effect");
        else if (from && !["ability: " + id].includes(from)) add(`${abilityName(id)} ${de(a)} (${nameOf(fromId)}).`, "info");
        else add(ABILITY_TEXT[id] ? fill(ABILITY_TEXT[id], a) : `${abilityName(id)} ${de(a)}.`, "info");
        break;
      }
      case "-endability": setMon(a, { ability: "" }); add(`¡Se ha anulado la habilidad ${de(a)}!`, "effect"); break;
      case "-item": {
        const id = clean(b);
        setMon(a, { item: id });
        if (silent) break;
        if (fromId === "frisk") add(`¡Cacheo ${of ? de(of) : ""} ha revelado ${itemName(id)} ${de(a)}!`, "effect");
        else if (fromId === "trick" || fromId === "switcheroo") add(`¡${Who(a)} ha recibido ${itemName(id)}!`, "effect");
        else add(`${Who(a)} tiene ${itemName(id)}.`, "minor");
        break;
      }
      case "-enditem": {
        const id = clean(b);
        const ate = tags.includes("[eat]");
        setMon(a, { item: "-" });
        if (silent) break;
        if (ate) add(`¡${Who(a)} se ha comido su ${itemName(id)}!`, "effect");
        else if (fromId === "knockoff") add(`¡${Who(a)} ha perdido el objeto ${itemName(id)}!`, "effect");
        else if (fromId === "stealeat" || fromId === "bugbite" || fromId === "pluck") add(`¡${Who(a)} ha perdido el objeto ${itemName(id)}!`, "effect");
        else if (fromId === "tearshell" || tags.includes("[weaken]")) add(`¡${itemName(id)} ha reducido el daño ${de(a)}!`, "effect");
        else add(`${Who(a)} ha usado el objeto ${itemName(id)}.`, "effect");
        break;
      }
      case "-start": {
        const id = clean(b);
        if (id === "typechange" || id === "typeadd") { const t = parts[3] ? parts[3].split("/").map((x) => toId(x)) : []; setMon(a, { types: id === "typeadd" ? [...(mon(a)?.types ?? []), ...t] : t }); add(`¡${Who(a)} ha cambiado de tipo a ${t.map((x) => TYPE_NAME[x as TypeId] ?? x).join("/")}!`, "effect"); break; }
        if (id === "disable") learn(a, toId(c));
        const vid = id.startsWith("perish") || id.startsWith("stockpile") ? id : id;
        addVol(a, vid);
        const tpl = START_TEXT[id];
        if (tpl === "" || silent) break;
        if (tpl) add(fill(tpl, a, c ? moveName(toId(c)) : ""), id === "confusion" || id === "substitute" ? good(a, false) : "effect");
        else if (fromId && !["flashfire"].includes(id)) add(`¡${Who(a)}: ${VOLATILE_LABEL[id] ?? nameOf(b)}!`, "effect");
        else add(`¡${Who(a)}: ${VOLATILE_LABEL[id] ?? nameOf(b)}!`, "effect");
        break;
      }
      case "-end": {
        const id = clean(b);
        delVol(a, id); if (id === "stockpile") for (const k of ["stockpile1", "stockpile2", "stockpile3"]) delVol(a, k);
        if (id.startsWith("perish")) break;
        if (silent) break;
        const tpl = END_TEXT[id];
        if (tpl === "") break;
        add(tpl ? fill(tpl, a) : `${VOLATILE_LABEL[id] ?? nameOf(b)} ${de(a)} ha terminado.`, "effect");
        break;
      }
      case "-singleturn": case "-singlemove": {
        const id = clean(b);
        const txt: Record<string, string> = { protect: "¡{n} se ha protegido!", detect: "¡{n} se ha protegido!", endure: "¡{n} se prepara para aguantar el golpe!", helpinghand: "¡{n} se prepara para ayudar!", focuspunch: "¡{n} se está concentrando!", beakblast: "¡{n} está calentando su pico!", shelltrap: "¡{n} ha puesto una trampa!", roost: "", spikyshield: "¡{n} se ha protegido!", kingsshield: "¡{n} se ha protegido!", banefulbunker: "¡{n} se ha protegido!", obstruct: "¡{n} se ha protegido!", silktrap: "¡{n} se ha protegido!", burningbulwark: "¡{n} se ha protegido!", maxguard: "¡{n} se ha protegido!", destinybond: "¡{n} quiere llevarse al rival consigo!", grudge: "¡{n} guarda rencor!", snatch: "¡{n} espera robar un movimiento!", magiccoat: "¡{n} ha creado una barrera reflectante!", instruct: "", counter: "", dragoncheer: "", quash: "" };
        if (txt[id] !== "" && !silent) add(fill(txt[id] ?? `¡{n}: ${moveName(id)}!`, a), "effect");
        break;
      }
      case "-activate": {
        const id = clean(b);
        const c = parts[3] && !parts[3].startsWith("[") ? parts[3] : "";
        const fl = from ? nameOf(fromId) : "";
        const txt: Record<string, string> = {
          protect: "¡{n} se ha protegido!", detect: "¡{n} se ha protegido!", endure: "¡{n} ha aguantado el golpe!", spikyshield: "¡{n} se ha protegido!", kingsshield: "¡{n} se ha protegido!", banefulbunker: "¡{n} se ha protegido!",
          obstruct: "¡{n} se ha protegido!", silktrap: "¡{n} se ha protegido!", burningbulwark: "¡{n} se ha protegido!", maxguard: "¡{n} se ha protegido!", quickguard: "¡Anticipo ha protegido a {n}!", wideguard: "¡Vastaguardia ha protegido a {n}!",
          matblock: "¡Escudo Tatami ha protegido a {n}!", craftyshield: "¡Truco Defensa ha protegido a {n}!", substitute: "El sustituto {de} ha recibido el daño.", confusion: "¡{n} está confuso!", attract: "¡{n} está enamorado!", bide: "¡{n} está acumulando energía!",
          trapped: "¡{n} no puede escapar!", partiallytrapped: "¡{n} está atrapado!", bind: "¡{n} está atrapado!", wrap: "¡{n} está atrapado!", firespin: "¡{n} está atrapado en el torbellino de fuego!", whirlpool: "¡{n} está atrapado en el remolino!",
          sandtomb: "¡{n} está atrapado en la arena!", infestation: "¡{n} está acosado!", magmastorm: "¡{n} está atrapado en el magma!", clamp: "¡{n} está atrapado!", snaptrap: "¡{n} está atrapado!", thundercage: "¡{n} está atrapado en la jaula!", mustrecharge: "",
          feint: "¡{n} ha perdido su protección!", sparklingaria: "", lockedmove: "", powder: "¡{n} se ha cubierto de polvo!", skydrop: "¡{n} ha sido llevado por los aires!", focussash: "¡{n} ha aguantado con su Banda Focus!", destinybond: "¡{n} se lleva al rival consigo!", grudge: "¡{n} guardó rencor!",
          perishsong: "¡Todos oyen el Canto Mortal!", poltergeist: "¡{n} es atacado por {m}!", stickyweb: "¡{n} ha caído en la Red Viscosa!", leppaberry: "", magiccoat: "¡{n} ha devuelto el movimiento!", snatch: "¡{n} ha robado el movimiento!", rage: "¡{n} se ha enfurecido!", ragepowder: "", followme: "¡{n} se ha convertido en el centro de atención!", helpinghand: "¡{n} se prepara para ayudar!",
          protosynthesis: "¡Paleosíntesis {de} se ha activado!", quarkdrive: "¡Carga Cuark {de} se ha activado!", gem: "¡{n} ha potenciado el movimiento!", charge: "", electromorphosis: "¡{n} se ha cargado de electricidad!", windpower: "¡{n} se ha cargado de electricidad!",
        };
        if (id === "mistyterrain" || id === "electricterrain" || id === "psychicterrain" || id === "grassyterrain") { add(`¡${Who(a)} está protegido por ${TERRAIN_NAME[id]}!`, "effect"); break; }
        if (silent) break;
        if (b.startsWith("ability:") || (abilityName(id) !== id && moveName(id) === id && itemName(id) === id)) {
          const ab = abilityName(id);
          if (ABILITY_TEXT[id]) add(fill(ABILITY_TEXT[id], a), "info"); else add(`¡${ab} ${de(a)} se ha activado!${c ? ` (${nameOf(c)})` : ""}`, "info");
          setMon(a, { ability: id });
        } else if (b.startsWith("item:")) add(`¡${itemName(id)} ${de(a)} se ha activado!`, "effect");
        else if (txt[id] !== undefined) { if (txt[id]) add(fill(txt[id], a, c ? itemName(clean(c)) : fl), "effect"); }
        else add(`¡${Who(a)}: ${moveName(id)}${c ? ` (${nameOf(c)})` : ""}!`, "effect");
        break;
      }
      case "win": s.winner = a; s.request = null; add(`¡${a} gana el combate!`, "win"); break;
      case "tie": s.winner = ""; s.request = null; add("¡Empate!", "win"); break;
      case "-endturn": break;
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
