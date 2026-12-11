// Genera movimientos, aprendizajes y objetos (en español) a partir de los CSV públicos de PokeAPI.
// Uso: node scripts/build-moves.mjs <carpeta-con-los-csv>
// CSV: https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv
import fs from "node:fs";
import path from "node:path";

const RAW = process.argv[2];
if (!RAW) throw new Error("Indica la carpeta con los CSV de PokeAPI");
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "src", "data");
const ES = "7", EN = "9";

function parseCSV(text) {
  const rows = [];
  let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}
const csv = (n) => parseCSV(fs.readFileSync(path.join(RAW, `${n}.csv`), "utf8"));
const clean = (s) => s.replace(/[\n\f­]+/g, " ").replace(/\s+/g, " ").trim();
const num = (s) => (s === "" ? null : Number(s));

// Preferencia de juego para textos y aprendizajes: Escarlata/Púrpura primero, luego hacia atrás.
const VG_PRIORITY = [25, 30, 24, 23, 20, 21, 22, 18, 17, 16, 15, 14, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 19];
const vgRank = (vg) => { const i = VG_PRIORITY.indexOf(+vg); return i === -1 ? 999 : i; };
const VG_NAME = {
  25: "Escarlata y Púrpura", 30: "Leyendas Z-A", 24: "Leyendas: Arceus", 23: "Diamante Brillante y Perla Reluciente", 20: "Espada y Escudo",
  21: "Espada y Escudo", 22: "Espada y Escudo", 18: "Ultrasol y Ultraluna", 17: "Sol y Luna", 16: "Rubí Omega y Zafiro Alfa", 15: "X e Y",
  14: "Negro 2 y Blanco 2", 12: "Oro HeartGold y Plata SoulSilver", 11: "Negro y Blanco", 10: "Platino", 9: "Diamante y Perla", 8: "Diamante y Perla",
  7: "Rojo Fuego y Verde Hoja", 6: "Esmeralda", 5: "Rubí y Zafiro", 4: "Cristal", 3: "Oro y Plata", 2: "Amarillo", 1: "Rojo y Azul", 19: "Let's Go",
};

// ── Movimientos ──
const typeIdent = Object.fromEntries(csv("types").map((t) => [t.id, t.identifier]));
const CAT = { 1: "estado", 2: "fisico", 3: "especial" };
const TARGET = {
  "specific-move": "Especial", "selected-pokemon-me-first": "Un rival", ally: "Un aliado", "users-field": "Su equipo", "user-or-ally": "Él o un aliado",
  "opponents-field": "Equipo rival", user: "Él mismo", "random-opponent": "Un rival al azar", "all-other-pokemon": "Todos los demás",
  "selected-pokemon": "Un Pokémon", "all-opponents": "Todos los rivales", "entire-field": "Todo el campo", "user-and-allies": "Él y sus aliados",
  "all-pokemon": "Todos", "all-allies": "Todos los aliados", "fainting-pokemon": "Pokémon debilitado",
};
const targetIdent = Object.fromEntries(csv("move_targets").map((t) => [t.id, t.identifier]));
const moveEs = {}, moveEn = {};
for (const n of csv("move_names")) { if (n.local_language_id === ES) moveEs[n.move_id] = n.name; if (n.local_language_id === EN) moveEn[n.move_id] = n.name; }
const moveText = {};
for (const f of csv("move_flavor_text")) {
  if (f.language_id !== ES) continue;
  const prev = moveText[f.move_id];
  if (!prev || vgRank(f.version_group_id) < vgRank(prev.vg)) moveText[f.move_id] = { vg: f.version_group_id, text: clean(f.flavor_text) };
}
const meta = Object.fromEntries(csv("move_meta").map((m) => [m.move_id, m]));

const moves = [];
for (const m of csv("moves")) {
  if (+m.id >= 10000 || !moveEs[m.id] || !typeIdent[m.type_id] || +m.type_id > 18) continue;
  const mt = meta[m.id];
  moves.push({
    id: +m.id, slug: m.identifier, name: moveEs[m.id], nameEn: moveEn[m.id] ?? m.identifier,
    type: typeIdent[m.type_id], cat: CAT[m.damage_class_id] ?? "estado",
    power: num(m.power), acc: num(m.accuracy), pp: num(m.pp), prio: +m.priority, gen: +m.generation_id,
    target: TARGET[targetIdent[m.target_id]] ?? "", chance: num(m.effect_chance),
    crit: mt ? +mt.crit_rate : 0, drain: mt ? +mt.drain : 0, heal: mt ? +mt.healing : 0,
    hits: mt && mt.min_hits ? [+mt.min_hits, +mt.max_hits] : null,
    text: moveText[m.id]?.text ?? "",
  });
}
const moveIds = new Set(moves.map((m) => m.id));
fs.writeFileSync(path.join(OUT, "moves.json"), JSON.stringify(moves));

// ── Aprendizajes: para cada Pokémon, el juego más reciente en el que existe ──
const index = JSON.parse(fs.readFileSync(path.join(OUT, "pokedex-index.json"), "utf8"));
const knownPokemon = new Set(index.map((p) => p.id));
const byPokemon = {};
for (const r of csv("pokemon_moves")) {
  const pid = +r.pokemon_id, mid = +r.move_id;
  if (!knownPokemon.has(pid) || !moveIds.has(mid) || vgRank(r.version_group_id) === 999) continue;
  (byPokemon[pid] ??= []).push(r);
}
const machineNum = {};
for (const m of csv("machines")) (machineNum[m.version_group_id] ??= {})[m.move_id] = +m.machine_number;

const learnsets = {};
const learners = {};
for (const [pid, rows] of Object.entries(byPokemon)) {
  const best = rows.reduce((a, r) => (vgRank(r.version_group_id) < vgRank(a) ? r.version_group_id : a), rows[0].version_group_id);
  const lv = new Map(), tm = new Map(), egg = new Set(), tutor = new Set();
  for (const r of rows) {
    if (r.version_group_id !== best) continue;
    const mid = +r.move_id;
    if (r.pokemon_move_method_id === "1") { const l = +r.level || 0; if (!lv.has(mid) || lv.get(mid) > l) lv.set(mid, l); }
    else if (r.pokemon_move_method_id === "4") tm.set(mid, machineNum[best]?.[mid] ?? 0);
    else if (r.pokemon_move_method_id === "2") egg.add(mid);
    else if (r.pokemon_move_method_id === "3") tutor.add(mid);
    else continue;
    (learners[mid] ??= new Set()).add(+pid);
  }
  learnsets[pid] = {
    vg: VG_NAME[best] ?? "",
    lv: [...lv].map(([m, l]) => [l, m]).sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    tm: [...tm].map(([m, n]) => [n, m]).sort((a, b) => a[0] - b[0]),
    egg: [...egg].sort((a, b) => a - b),
    tutor: [...tutor].filter((m) => !lv.has(m) && !tm.has(m)).sort((a, b) => a - b),
  };
}
fs.writeFileSync(path.join(OUT, "learnsets.json"), JSON.stringify(learnsets));
fs.writeFileSync(path.join(OUT, "move-learners.json"), JSON.stringify(Object.fromEntries(Object.entries(learners).map(([m, s]) => [m, [...s].sort((a, b) => a - b)]))));

// ── Objetos ──
const CATEGORY_ES = {
  "stat-boosts": "Potenciadores de combate", "effort-drop": "Bayas reductoras de EV", medicine: "Bayas curativas", other: "Otras bayas",
  "in-a-pinch": "Bayas de apuro", "picky-healing": "Bayas de sabor", "type-protection": "Bayas de resistencia", "baking-only": "Bayas de repostería",
  collectibles: "Coleccionables", evolution: "Objetos evolutivos", spelunking: "Exploración", "held-items": "Objetos equipables", choice: "Objetos elección",
  "effort-training": "Entrenamiento de EV", "bad-held-items": "Objetos perjudiciales", training: "Entrenamiento", plates: "Tablas", "species-specific": "Exclusivos de especie",
  "type-enhancement": "Potenciadores de tipo", loot: "Objetos de valor", vitamins: "Vitaminas", healing: "Curación", "pp-recovery": "Recuperar PP",
  revival: "Revivir", "status-cures": "Curar estados", mulch: "Abonos", "special-balls": "Poké Balls especiales", "standard-balls": "Poké Balls",
  "dex-completion": "Pokédex", scarves: "Pañuelos", flutes: "Flautas", "apricorn-balls": "Bonguri Balls", jewels: "Gemas", "mega-stones": "Megapiedras",
  memories: "Discos", "species-candies": "Caramelos", "catching-bonus": "Ayuda de captura", "nature-mints": "Mentas", "tera-shard": "Teralitos",
};
// Categorías que solo ensucian la lista (caramelos de Leyendas, abonos, coleccionables…)
const SKIP = new Set(["species-candies", "mulch", "collectibles", "dex-completion", "spelunking", "baking-only"]);
const POCKET_ES = { 1: "Objetos", 2: "Medicinas", 3: "Poké Balls", 5: "Bayas", 7: "Combate" };
const cats = Object.fromEntries(csv("item_categories").map((c) => [c.id, c]));
const itemEs = {};
for (const n of csv("item_names")) if (n.local_language_id === ES) itemEs[n.item_id] = n.name;
const itemText = {};
for (const f of csv("item_flavor_text")) {
  if (f.language_id !== ES) continue;
  const prev = itemText[f.item_id];
  if (!prev || vgRank(f.version_group_id) < vgRank(prev.vg)) itemText[f.item_id] = { vg: f.version_group_id, text: clean(f.flavor_text) };
}
const items = [];
const seen = new Set();
for (const it of csv("items")) {
  const c = cats[it.category_id];
  if (c && SKIP.has(c.identifier)) continue;
  if (!c || !CATEGORY_ES[c.identifier] || !POCKET_ES[c.pocket_id] || !itemEs[it.id] || !itemText[it.id]) continue;
  if (seen.has(itemEs[it.id])) continue; // duplicados de juegos distintos
  seen.add(itemEs[it.id]);
  items.push({ id: +it.id, slug: it.identifier, name: itemEs[it.id], cat: CATEGORY_ES[c.identifier], pocket: POCKET_ES[c.pocket_id], cost: +it.cost || 0, fling: num(it.fling_power), text: itemText[it.id].text });
}
items.sort((a, b) => a.name.localeCompare(b.name, "es"));
fs.writeFileSync(path.join(OUT, "items.json"), JSON.stringify(items));

console.log(`Movimientos: ${moves.length} · Aprendizajes: ${Object.keys(learnsets).length} Pokémon · Objetos: ${items.length}`);
