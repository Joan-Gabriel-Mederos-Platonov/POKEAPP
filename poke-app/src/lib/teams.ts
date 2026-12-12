// Poke KBT · src/lib/teams.ts
// Equipos del teambuilder: formato de texto de Showdown (importar/exportar) y traducciones al español.
// Se usa en el navegador y en el servidor.
import sd from "@/data/sd-es.json";
import { STAT_KEYS, type StatKey } from "@/lib/competitive";
import type { TypeId } from "@/lib/pokemon";

type MoveRow = [number, string, string, string, number, string];
export const SD = {
  species: sd.species as Record<string, string>,
  moves: sd.moves as unknown as Record<string, MoveRow>,
  abilities: sd.abilities as unknown as Record<string, [string, string]>,
  items: sd.items as unknown as Record<string, [string, string]>,
  speciesAbilities: sd.speciesAbilities as Record<string, string[]>,
  sprite: sd.sprite as Record<string, number>,
};

export const toId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export const moveName = (id: string) => SD.moves[id]?.[1] ?? id;
export const moveType = (id: string) => (SD.moves[id]?.[2] ?? "normal") as TypeId | "stellar";
export const abilityName = (id: string) => SD.abilities[id]?.[0] ?? id;
export const itemName = (id: string) => SD.items[id]?.[0] ?? id;
/** id de la Pokédex de la web a partir del nombre o id de Showdown (para sprites). */
export const dexIdFromSd = (name: string) => SD.sprite[toId(name)] ?? SD.sprite[toId(name.split("-")[0])] ?? 0;

export const FORMATS = [
  { id: "gen9ou", name: "OU (9ª gen)" },
  { id: "gen9ubers", name: "Ubers (9ª gen)" },
  { id: "gen9uu", name: "UU (9ª gen)" },
  { id: "gen9ru", name: "RU (9ª gen)" },
  { id: "gen9nu", name: "NU (9ª gen)" },
  { id: "gen9lc", name: "Little Cup (9ª gen)" },
  { id: "gen9monotype", name: "Monotipo (9ª gen)" },
  { id: "gen9anythinggoes", name: "Anything Goes (9ª gen)" },
  { id: "gen9doublesou", name: "Dobles OU (9ª gen)" },
  { id: "gen9customgame", name: "Libre (sin reglas)" },
];
export const formatName = (id: string) => FORMATS.find((f) => f.id === id)?.name ?? id;

export type MonSet = {
  species: number;          // id de la Pokédex de la web
  nickname: string;
  item: string;             // id de Showdown
  ability: string;          // id de Showdown
  moves: string[];          // ids de Showdown (hasta 4)
  nature: string;           // id en inglés (adamant…)
  evs: number[];            // PS, Atq, Def, AtEsp, DefEsp, Vel
  ivs: number[];
  level: number;
  tera: TypeId | "stellar" | "";
  gender: "" | "M" | "F";
  shiny: boolean;
};
export const emptySet = (species = 0): MonSet => ({
  species, nickname: "", item: "", ability: SD.speciesAbilities[String(species)]?.[0] ?? "", moves: [], nature: "serious",
  evs: [0, 0, 0, 0, 0, 0], ivs: [31, 31, 31, 31, 31, 31], level: 100, tera: "", gender: "", shiny: false,
});

const SD_STAT: Record<string, StatKey> = { hp: "hp", atk: "atk", def: "def", spa: "spa", spd: "spd", spe: "spe" };
const STAT_TEXT: Record<StatKey, string> = { hp: "HP", atk: "Atk", def: "Def", spa: "SpA", spd: "SpD", spe: "Spe" };
const SPECIES_BY_SD = new Map<string, number>();
for (const [id, name] of Object.entries(SD.species)) SPECIES_BY_SD.set(toId(name), Number(id));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Exporta en el formato de texto de Showdown (en inglés, para poder pegarlo en Showdown). */
export function exportTeam(sets: MonSet[]): string {
  return sets.filter((s) => SD.species[String(s.species)]).map((s) => {
    const species = SD.species[String(s.species)];
    let head = s.nickname && s.nickname !== species ? `${s.nickname} (${species})` : species;
    if (s.gender) head += ` (${s.gender})`;
    if (s.item) head += ` @ ${SD.items[s.item]?.[1] ?? s.item}`;
    const lines = [head];
    if (s.ability) lines.push(`Ability: ${SD.abilities[s.ability]?.[1] ?? s.ability}`);
    if (s.level !== 100) lines.push(`Level: ${s.level}`);
    if (s.shiny) lines.push("Shiny: Yes");
    if (s.tera) lines.push(`Tera Type: ${cap(s.tera)}`);
    const evs = STAT_KEYS.map((k, i) => (s.evs[i] ? `${s.evs[i]} ${STAT_TEXT[k]}` : "")).filter(Boolean);
    if (evs.length) lines.push(`EVs: ${evs.join(" / ")}`);
    if (s.nature) lines.push(`${cap(s.nature)} Nature`);
    const ivs = STAT_KEYS.map((k, i) => (s.ivs[i] !== 31 ? `${s.ivs[i]} ${STAT_TEXT[k]}` : "")).filter(Boolean);
    if (ivs.length) lines.push(`IVs: ${ivs.join(" / ")}`);
    for (const m of s.moves) if (m) lines.push(`- ${SD.moves[m]?.[5] ?? m}`);
    return lines.join("\n");
  }).join("\n\n");
}

const statIndex = (t: string) => {
  const k = SD_STAT[toId(t).replace("spatk", "spa").replace("spdef", "spd").replace("speed", "spe").replace("attack", "atk").replace("defense", "def")];
  return k ? STAT_KEYS.indexOf(k) : -1;
};

/** Lee un equipo en texto de Showdown. Devuelve los sets y los avisos de lo que no se entendió. */
export function importTeam(text: string): { sets: MonSet[]; warnings: string[] } {
  const sets: MonSet[] = [];
  const warnings: string[] = [];
  for (const block of text.replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length || lines[0].startsWith("===")) continue;
    let [head, item] = lines[0].split(" @ ");
    const set = emptySet();
    const g = /\((M|F)\)\s*$/.exec(head);
    if (g) { set.gender = g[1] as "M" | "F"; head = head.slice(0, g.index).trim(); }
    let name = head;
    const nick = /^(.*)\(([^()]+)\)\s*$/.exec(head);
    if (nick) { set.nickname = nick[1].trim(); name = nick[2]; }
    const species = SPECIES_BY_SD.get(toId(name));
    if (!species) { warnings.push(`No reconozco el Pokémon "${name.trim()}".`); continue; }
    set.species = species;
    set.ability = SD.speciesAbilities[String(species)]?.[0] ?? "";
    if (item) { const id = toId(item); if (SD.items[id]) set.item = id; else warnings.push(`Objeto desconocido: ${item.trim()}.`); }
    for (const l of lines.slice(1)) {
      const [key, ...rest] = l.split(":");
      const val = rest.join(":").trim();
      if (l.startsWith("-")) {
        const id = toId(l.slice(1).replace(/\[.*\]/, ""));
        const mid = id.startsWith("hiddenpower") ? "hiddenpower" : id;
        if (SD.moves[mid]) { if (set.moves.length < 4) set.moves.push(mid); } else warnings.push(`Movimiento desconocido: ${l.slice(1).trim()}.`);
      } else if (/ Nature$/.test(l)) set.nature = toId(l.replace(/ Nature$/, ""));
      else if (key === "Ability") { const id = toId(val); if (SD.abilities[id]) set.ability = id; }
      else if (key === "Level") set.level = Math.max(1, Math.min(100, Number(val) || 100));
      else if (key === "Shiny") set.shiny = /yes/i.test(val);
      else if (key === "Tera Type") set.tera = toId(val) as MonSet["tera"];
      else if (key === "EVs" || key === "IVs") {
        for (const part of val.split("/")) {
          const m = /(\d+)\s+(.+)/.exec(part.trim());
          const i = m ? statIndex(m[2]) : -1;
          if (m && i >= 0) (key === "EVs" ? set.evs : set.ivs)[i] = Math.max(0, Math.min(key === "EVs" ? 252 : 31, Number(m[1])));
        }
      }
    }
    sets.push(set);
    if (sets.length === 6) break;
  }
  return { sets, warnings };
}

/**
 * Problemas que impiden usar un equipo en un combate (en español). Vacío = el equipo sirve.
 * nameOf da el nombre que se enseña de cada Pokémon (por defecto, el mote o el nombre de Showdown).
 */
export function teamProblems(sets: MonSet[], nameOf: (s: MonSet) => string = (s) => s.nickname || SD.species[String(s.species)] || "Un Pokémon"): string[] {
  if (!sets.length) return ["El equipo está vacío."];
  const out: string[] = [];
  if (sets.length > 6) out.push("Un equipo puede tener como mucho 6 Pokémon.");
  for (const s of sets) {
    if (!s.species) { out.push("Hay un hueco sin Pokémon elegido."); continue; }
    if (!s.moves.filter(Boolean).length) out.push(`${nameOf(s)} no tiene movimientos.`);
  }
  return out;
}

export const TEAM_LIMITS = { teams: 50, name: 60, data: 6000 };
export type SavedTeam = { id: string; name: string; format: string; data: string; updated_at: string };
