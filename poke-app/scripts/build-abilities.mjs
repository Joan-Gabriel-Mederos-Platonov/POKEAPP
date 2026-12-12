// Genera src/data/abilities.json (habilidades en español + qué Pokémon las tienen) a partir de los CSV públicos de PokeAPI.
// Uso: node scripts/build-abilities.mjs <carpeta-con-los-csv>   (abilities, ability_names, ability_flavor_text, pokemon_abilities)
import fs from "node:fs";
import path from "node:path";

const RAW = process.argv[2];
if (!RAW) throw new Error("Indica la carpeta con los CSV de PokeAPI");
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "src", "data");
const ES = "7", EN = "9";

function parseCSV(text) {
  const rows = []; let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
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

const es = {}, en = {};
for (const n of csv("ability_names")) { if (n.local_language_id === ES) es[n.ability_id] = n.name; if (n.local_language_id === EN) en[n.ability_id] = n.name; }
// Texto: el del juego más reciente que lo tenga en español (version_group_id mayor, salvo Let's Go = 19 que se trata como antiguo).
const rank = (vg) => (+vg === 19 ? 0 : +vg);
const text = {};
for (const f of csv("ability_flavor_text")) {
  if (f.language_id !== ES) continue;
  const prev = text[f.ability_id];
  if (!prev || rank(f.version_group_id) > rank(prev.vg)) text[f.ability_id] = { vg: f.version_group_id, text: clean(f.flavor_text) };
}
const owners = {};
for (const r of csv("pokemon_abilities")) {
  const o = (owners[r.ability_id] ??= { n: new Set(), h: new Set() });
  (r.is_hidden === "1" ? o.h : o.n).add(+r.pokemon_id);
}
const abilities = csv("abilities")
  .filter((a) => a.is_main_series === "1" && es[a.id])
  .map((a) => {
    const o = owners[a.id] ?? { n: new Set(), h: new Set() };
    return {
      id: +a.id, slug: a.identifier, name: es[a.id], nameEn: en[a.id] ?? a.identifier, gen: +a.generation_id,
      text: text[a.id]?.text ?? "", normal: [...o.n].sort((x, y) => x - y), hidden: [...o.h].filter((x) => !o.n.has(x)).sort((x, y) => x - y),
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name, "es"));
fs.writeFileSync(path.join(OUT, "abilities.json"), JSON.stringify(abilities));
console.log(abilities.length, "habilidades;", abilities.filter((a) => !a.text).length, "sin texto");
