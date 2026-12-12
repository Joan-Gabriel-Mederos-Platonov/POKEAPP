// Genera src/data/sd-es.json: traducción entre los nombres de Showdown (motor de combate) y los datos en español de la web.
// Uso: node scripts/build-showdown.mjs <carpeta CSV de PokeAPI>
import fs from "node:fs";
import path from "node:path";
import { Dex } from "@pkmn/sim";

const [csvDir] = process.argv.slice(2);
if (!csvDir) { console.error("Uso: node scripts/build-showdown.mjs <csv>"); process.exit(1); }
const csv = (f) => {
  const [head, ...rows] = fs.readFileSync(path.join(csvDir, f), "utf8").trim().split(/\r?\n/);
  const keys = head.split(",");
  return rows.map((r) => Object.fromEntries(r.split(",").map((v, i) => [keys[i], v])));
};
const toId = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const dex = Dex.forGen(9);

// Pokémon
const index = JSON.parse(fs.readFileSync("src/data/pokedex-index.json", "utf8"));
const bySlug = new Map();
for (const p of index) bySlug.set(toId(p.slug), p.id);
for (const p of index) { const alt = p.slug.replace(/-(breed|mask|plumage|standard|ordinary|aria|incarnate|altered|land|red-striped|average|50|baile|midday|solo|disguised|amped|ice|full-belly|male|single-strike|family-of-four|zero|teal-mask|curly|green-plumage|two-segment|natural)$/, "").replace(/-female$/, "-f"); if (!bySlug.has(toId(alt))) bySlug.set(toId(alt), p.id); }
const ALIAS = { nidoranf: "nidoran-f", nidoranm: "nidoran-m", necrozmaduskmane: "necrozma-dusk", necrozmadawnwings: "necrozma-dawn", greninjabond: "greninja-battle-bond", mrmime: "mr-mime", mimejr: "mime-jr", typenull: "type-null" };
for (const [sd, slug] of Object.entries(ALIAS)) { const p = index.find((x) => x.slug === slug); if (p) bySlug.set(sd, p.id); }
const species = {}; // id de la web -> nombre de Showdown
const sdToOur = {};
let lost = [];
for (const s of dex.species.all()) {
  if (s.isNonstandard && s.isNonstandard !== "Past") continue;
  if (s.battleOnly || s.forme === "Gmax") continue;
  let id = bySlug.get(s.id);
  if (!id && s.baseSpecies === s.name) id = index.find((x) => !x.form && x.slug.startsWith(s.id + "-"))?.id;
  if (!id && s.baseSpecies !== s.name) id = bySlug.get(toId(s.baseSpecies)) ?? index.find((x) => !x.form && x.slug.startsWith(toId(s.baseSpecies) + "-"))?.id;
  if (!id) { lost.push(s.name); continue; }
  if (!species[id]) species[id] = s.name;
  sdToOur[s.id] = id;
}

// Movimientos
const moves = JSON.parse(fs.readFileSync("src/data/moves.json", "utf8"));
const ourMove = new Map();
for (const m of moves) { ourMove.set(toId(m.slug), m); if (m.nameEn) ourMove.set(toId(m.nameEn), m); }
const mv = {}; // id de Showdown -> [id web, nombre, tipo, categoría, potencia, nombre en inglés]
for (const m of dex.moves.all()) {
  if (m.isNonstandard && m.isNonstandard !== "Past") continue;
  if (m.isZ || m.isMax) continue;
  const o = ourMove.get(m.id);
  mv[m.id] = [o?.id ?? 0, o?.name ?? m.name, m.type.toLowerCase(), m.category === "Physical" ? "fisico" : m.category === "Special" ? "especial" : "estado", m.basePower, m.name];
}

// Habilidades
const abilEs = new Map(csv("ability_names.csv").filter((r) => r.local_language_id === "7").map((r) => [r.ability_id, r.name]));
const abilByName = new Map(csv("abilities.csv").map((a) => [toId(a.identifier), abilEs.get(a.id)]));
const ab = {};
for (const a of dex.abilities.all()) if (!a.isNonstandard || a.isNonstandard === "Past") ab[a.id] = [abilByName.get(a.id) ?? a.name, a.name];

// Objetos (solo los que se pueden llevar en combate)
const items = JSON.parse(fs.readFileSync("src/data/items.json", "utf8"));
const itemBy = new Map(items.map((i) => [toId(i.slug), i.name]));
const itemEs = new Map(csv("item_names.csv").filter((r) => r.local_language_id === "7").map((r) => [r.item_id, r.name]));
for (const r of csv("items.csv")) if (!itemBy.has(toId(r.identifier)) && itemEs.has(r.id)) itemBy.set(toId(r.identifier), itemEs.get(r.id));
const it = {};
for (const i of dex.items.all()) {
  if (i.isNonstandard) continue;
  if (/fossil|^tr\d|mail$/.test(i.id) || i.isPokeball || i.zMove || i.isGem && i.id !== "normalgem") continue;
  it[i.id] = [itemBy.get(i.id) ?? i.name, i.name];
}

// Habilidades posibles de cada Pokémon
const abilities = {};
for (const [sdId, id] of Object.entries(sdToOur)) {
  const s = dex.species.get(sdId);
  if (species[id] !== s.name) continue;
  abilities[id] = [...new Set(Object.values(s.abilities))].map(toId);
}

fs.writeFileSync("src/data/sd-es.json", JSON.stringify({ species, moves: mv, abilities: ab, items: it, speciesAbilities: abilities, sprite: sdToOur }));
const untrMoves = Object.entries(mv).filter(([, v]) => !v[0]).map(([k]) => k);
console.log(`pokémon ${Object.keys(species).length} · sin emparejar ${lost.length} (${lost.slice(0, 40).join(", ")}) · movimientos ${Object.keys(mv).length} sin traducir ${untrMoves.length} (${untrMoves.slice(0, 20).join(", ")}) · habilidades ${Object.keys(ab).length} · objetos ${Object.keys(it).length} sin traducir ${Object.entries(it).filter(([k, v]) => !itemBy.has(k)).length}`);
