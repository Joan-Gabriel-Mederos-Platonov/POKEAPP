// Genera src/data/competitive.json y src/data/base-stats.json: tiers de Smogon (9ª gen), sets orientativos de los combates
// aleatorios de Showdown y naturalezas en español.
// Uso: node scripts/build-competitive.mjs <carpeta CSV de PokeAPI> <carpeta con formats-data.ts y sets9.json de pokemon-showdown>
import fs from "node:fs";
import path from "node:path";

const [csvDir, sdDir] = process.argv.slice(2);
if (!csvDir || !sdDir) { console.error("Uso: node scripts/build-competitive.mjs <csv> <showdown>"); process.exit(1); }
const csv = (f) => {
  const [head, ...rows] = fs.readFileSync(path.join(csvDir, f), "utf8").trim().split(/\r?\n/);
  const keys = head.split(",");
  return rows.map((r) => Object.fromEntries(r.split(",").map((v, i) => [keys[i], v])));
};
const toId = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Pokémon: id de Showdown -> id de la Pokédex de la web
const index = JSON.parse(fs.readFileSync("src/data/pokedex-index.json", "utf8"));
const bySd = new Map();
for (const p of index) bySd.set(toId(p.slug), p.id);
for (const p of index) if (!p.form) { const base = toId(p.slug.split("-")[0]); if (!bySd.has(base)) bySd.set(base, p.id); }
for (const p of index) {
  const alt = p.slug.replace(/-(breed|mask|plumage)$/, "").replace(/-female$/, "-f");
  if (!bySd.has(toId(alt))) bySd.set(toId(alt), p.id);
}
const ALIAS = { nidoranf: "nidoran-f", nidoranm: "nidoran-m", necrozmaduskmane: "necrozma-dusk", necrozmadawnwings: "necrozma-dawn", greninjabond: "greninja-battle-bond" };
for (const [sd, slug] of Object.entries(ALIAS)) { const p = index.find((x) => x.slug === slug); if (p) bySd.set(sd, p.id); }

// Tiers (formato de individuales de 9ª gen)
const src = fs.readFileSync(path.join(sdDir, "formats-data.ts"), "utf8");
const tiers = {};
let missing = 0;
for (const m of src.matchAll(/\n\t([a-z0-9]+): \{([^}]*)\}/g)) {
  const t = /\btier: "([^"]+)"/.exec(m[2])?.[1];
  if (!t || t === "Illegal" || t.startsWith("CAP") || /isNonstandard/.test(m[2])) continue;
  const id = bySd.get(m[1]);
  if (!id) { missing++; continue; }
  tiers[id] = t.replace(/[()]/g, "");
}

// Movimientos, habilidades y tipos
const moves = JSON.parse(fs.readFileSync("src/data/moves.json", "utf8"));
const moveBySd = new Map(moves.map((m) => [toId(m.nameEn ?? m.slug), m.id]));
for (const m of moves) moveBySd.set(toId(m.slug), m.id);
const abil = csv("abilities.csv");
const abilEs = new Map(csv("ability_names.csv").filter((r) => r.local_language_id === "7").map((r) => [r.ability_id, r.name]));
const abilBySd = new Map(abil.map((a) => [toId(a.identifier), abilEs.get(a.id) ?? a.identifier]));
const TYPES = ["normal", "fighting", "flying", "poison", "ground", "rock", "bug", "ghost", "steel", "fire", "water", "grass", "electric", "psychic", "ice", "dragon", "dark", "fairy", "stellar"];

const raw = JSON.parse(fs.readFileSync(path.join(sdDir, "sets9.json"), "utf8"));
const sets = {};
let lostMoves = new Set();
for (const [sd, v] of Object.entries(raw)) {
  const id = bySd.get(sd);
  if (!id) { missing++; continue; }
  sets[id] = {
    level: v.level,
    sets: v.sets.map((s) => ({
      role: s.role,
      moves: s.movepool.map((n) => { const mid = moveBySd.get(toId(n)); if (!mid) lostMoves.add(n); return mid ?? n; }),
      abilities: s.abilities.map((a) => abilBySd.get(toId(a)) ?? a),
      tera: (s.teraTypes ?? []).map((t) => t.toLowerCase()).filter((t) => TYPES.includes(t)),
    })),
  };
}

// Naturalezas
const STAT = { 2: "atk", 3: "def", 4: "spa", 5: "spd", 6: "spe" };
const natEs = new Map(csv("nature_names.csv").filter((r) => r.local_language_id === "7").map((r) => [r.nature_id, r.name]));
const natures = csv("natures.csv").map((n) => ({
  id: n.identifier, name: natEs.get(n.id) ?? n.identifier,
  up: n.increased_stat_id === n.decreased_stat_id ? null : STAT[n.increased_stat_id],
  down: n.increased_stat_id === n.decreased_stat_id ? null : STAT[n.decreased_stat_id],
})).sort((a, b) => a.name.localeCompare(b.name, "es"));

// Estadísticas base (para la calculadora, sin cargar todas las fichas en el navegador)
const details = JSON.parse(fs.readFileSync("src/data/pokedex-details.json", "utf8"));
const base = Object.fromEntries(Object.entries(details).map(([k, v]) => [k, [v.stats.hp, v.stats.atk, v.stats.def, v.stats.spa, v.stats.spd, v.stats.spe]]));
fs.writeFileSync("src/data/base-stats.json", JSON.stringify(base));

fs.writeFileSync("src/data/competitive.json", JSON.stringify({ tiers, sets, natures }));
console.log(`tiers ${Object.keys(tiers).length} · sets ${Object.keys(sets).length} · naturalezas ${natures.length} · sin emparejar ${missing} · movimientos sin traducir ${[...lostMoves].join(", ") || 0}`);
