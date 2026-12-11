// Genera los JSON de datos de la app a partir de los CSV públicos de PokeAPI.
// Uso: node scripts/build-data.mjs <carpeta-con-los-csv>
// Los CSV están en https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv
import fs from "node:fs";
import path from "node:path";

const RAW = process.argv[2];
if (!RAW) throw new Error("Indica la carpeta con los CSV de PokeAPI");
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "src", "data");
fs.mkdirSync(OUT, { recursive: true });
const ES = "7";
const EN = "9";

function parseCSV(text) {
  const rows = [];
  let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else q = false;
      } else field += c;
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

// Tipos (los 18 jugables)
const typeIdent = Object.fromEntries(csv("types").map((t) => [t.id, t.identifier]));
const typeEs = Object.fromEntries(csv("type_names").filter((t) => t.local_language_id === ES).map((t) => [t.type_id, t.name]));
const TYPE_IDS = Object.keys(typeIdent).filter((id) => +id <= 18);
const types = TYPE_IDS.map((id) => ({ id: typeIdent[id], name: typeEs[id] }));
const efficacy = {};
for (const e of csv("type_efficacy")) {
  if (!TYPE_IDS.includes(e.damage_type_id) || !TYPE_IDS.includes(e.target_type_id)) continue;
  (efficacy[typeIdent[e.damage_type_id]] ??= {})[typeIdent[e.target_type_id]] = +e.damage_factor / 100;
}
fs.writeFileSync(path.join(OUT, "types.json"), JSON.stringify({ types, efficacy }));

// Especies
const species = Object.fromEntries(csv("pokemon_species").map((s) => [s.id, s]));
const speciesNames = {}, speciesNamesEn = {};
for (const n of csv("pokemon_species_names")) {
  if (n.local_language_id === ES) speciesNames[n.pokemon_species_id] = { name: n.name, genus: n.genus };
  if (n.local_language_id === EN) speciesNamesEn[n.pokemon_species_id] = n.name;
}
const flavor = {};
for (const f of csv("pokemon_species_flavor_text")) {
  if (f.language_id !== ES) continue;
  const prev = flavor[f.species_id];
  if (!prev || +f.version_id > prev.v) flavor[f.species_id] = { v: +f.version_id, text: clean(f.flavor_text) };
}

// Habilidades
const abilityEs = {};
for (const a of csv("ability_names")) if (a.local_language_id === ES) abilityEs[a.ability_id] = a.name;
const abilityIdent = Object.fromEntries(csv("abilities").map((a) => [a.id, a.identifier]));
const abilityText = {};
for (const a of csv("ability_flavor_text")) {
  if (a.language_id !== ES) continue;
  const prev = abilityText[a.ability_id];
  if (!prev || +a.version_group_id > prev.v) abilityText[a.ability_id] = { v: +a.version_group_id, text: clean(a.flavor_text) };
}

// Pokémon (incluye formas)
const pokemon = csv("pokemon");
const ptypes = {};
for (const t of csv("pokemon_types")) (ptypes[t.pokemon_id] ??= []).push([+t.slot, typeIdent[t.type_id]]);
const STAT_KEYS = { 1: "hp", 2: "atk", 3: "def", 4: "spa", 5: "spd", 6: "spe" };
const pstats = {};
for (const s of csv("pokemon_stats")) if (STAT_KEYS[s.stat_id]) (pstats[s.pokemon_id] ??= {})[STAT_KEYS[s.stat_id]] = +s.base_stat;
const pabil = {};
for (const a of csv("pokemon_abilities")) (pabil[a.pokemon_id] ??= []).push({ id: abilityIdent[a.ability_id], name: abilityEs[a.ability_id] ?? abilityIdent[a.ability_id], hidden: a.is_hidden === "1", slot: +a.slot, text: abilityText[a.ability_id]?.text ?? "" });

const forms = csv("pokemon_forms");
const formNames = {};
for (const f of csv("pokemon_form_names")) if (f.local_language_id === ES) formNames[f.pokemon_form_id] = f;
const defaultFormOf = {};
for (const f of forms) if (f.is_default === "1") defaultFormOf[f.pokemon_id] = f;

// Evoluciones
const itemEs = {};
for (const i of csv("item_names")) if (i.local_language_id === ES) itemEs[i.item_id] = i.name;
const evoBySpecies = {};
for (const e of csv("pokemon_evolution")) {
  if (evoBySpecies[e.evolved_species_id]) continue;
  let how = "";
  if (e.evolution_trigger_id === "1") {
    how = e.minimum_level ? `Nivel ${e.minimum_level}` : e.minimum_happiness ? "Amistad" : e.minimum_affection ? "Afecto" : e.known_move_id ? "Subir de nivel conociendo un movimiento" : e.location_id ? "Subir de nivel en un lugar concreto" : "Subir de nivel";
    if (e.time_of_day === "day") how += " (de día)";
    if (e.time_of_day === "night") how += " (de noche)";
    if (e.held_item_id && itemEs[e.held_item_id]) how += ` con ${itemEs[e.held_item_id]}`;
  } else if (e.evolution_trigger_id === "2") how = "Intercambio" + (e.held_item_id && itemEs[e.held_item_id] ? ` con ${itemEs[e.held_item_id]}` : "");
  else if (e.evolution_trigger_id === "3") how = itemEs[e.trigger_item_id] ?? "Usar objeto";
  else how = "Condición especial";
  evoBySpecies[e.evolved_species_id] = how;
}
const chains = {};
for (const s of Object.values(species)) (chains[s.evolution_chain_id] ??= []).push(s);

const GEN_OF_VG = Object.fromEntries(csv("version_groups").map((v) => [v.id, +v.generation_id]));

const REGION = { alola: "Alola", galar: "Galar", hisui: "Hisui", paldea: "Paldea" };
const FORM_ES = {
  origin: "Forma Origen", therian: "Forma Tótem", incarnate: "Forma Avatar", "paldea-aqua-breed": "Raza Acuática",
  "paldea-blaze-breed": "Raza Ardiente", "paldea-combat-breed": "Raza Combatiente", "battle-bond": "Fuerte Afecto",
  "sprinting-build": "Forma Esprint", "glide-mode": "Modo Planeo", "limited-build": "Forma Limitada", "low-power-mode": "Modo Baja Potencia",
  "drive-mode": "Modo Conducción", "aquatic-mode": "Modo Acuático", "swimming-build": "Forma Nado", "gliding-build": "Forma Planeo",
  "aquatic-build": "Forma Acuática", "low-power-mode": "Modo Bajo Consumo",
};
function autoFormName(ident, spIdent, esName) {
  const suffix = ident.startsWith(spIdent + "-") ? ident.slice(spIdent.length + 1) : ident;
  const parts = suffix.split("-");
  if (parts[0] === "mega") return `Mega-${esName}${parts[1] ? " " + parts[1].toUpperCase() : ""}`;
  if (REGION[parts[0]]) return `${esName} (Forma de ${REGION[parts[0]]}${parts[1] ? " " + parts.slice(1).join(" ") : ""})`;
  if (parts[0] === "primal") return `${esName} Primigenio`;
  const key = parts.join("-");
  if (FORM_ES[key]) return `${esName} (${FORM_ES[key]})`;
  return `${esName} (${parts.join(" ")})`;
}
const index = [];
const details = {};
for (const p of pokemon) {
  const sp = species[p.species_id];
  if (!sp) continue;
  const isDefault = p.is_default === "1";
  const form = defaultFormOf[p.id];
  const fn = form ? formNames[form.id] : undefined;
  // Saltamos formas cosméticas sin interés (Pikachu con gorra/cosplay, Totem, Gigamax...)
  if (!isDefault && /-(totem|cap|starter|gmax|rock-star|belle|pop-star|phd|libre|cosplay)(-|$)/.test(p.identifier)) continue;
  const t = (ptypes[p.id] ?? []).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const esName = speciesNames[sp.id]?.name ?? sp.identifier;
  const formLabel = isDefault ? "" : (fn?.pokemon_name || (fn?.form_name ? (/^Mega-|Primigenio/.test(fn.form_name) ? fn.form_name : `${esName} (${fn.form_name})`) : autoFormName(p.identifier, sp.identifier, esName)));
  const gen = isDefault ? +sp.generation_id : (form ? GEN_OF_VG[form.introduced_in_version_group_id] ?? +sp.generation_id : +sp.generation_id);
  const entry = {
    id: +p.id, dex: +sp.id, slug: p.identifier, name: isDefault ? esName : formLabel, types: t, gen,
    ...(isDefault ? {} : { form: true, mega: form?.is_mega === "1" }),
    ...(sp.is_legendary === "1" ? { legendary: true } : {}), ...(sp.is_mythical === "1" ? { mythical: true } : {}),
    bst: Object.values(pstats[p.id] ?? {}).reduce((a, b) => a + b, 0),
  };
  index.push(entry);
  details[p.id] = {
    ...entry,
    nameEn: speciesNamesEn[sp.id] ?? sp.identifier,
    speciesName: esName,
    genus: speciesNames[sp.id]?.genus ?? "",
    description: flavor[sp.id]?.text ?? "",
    height: +p.height / 10, weight: +p.weight / 10,
    stats: pstats[p.id],
    abilities: (pabil[p.id] ?? []).sort((a, b) => a.slot - b.slot),
    captureRate: +sp.capture_rate, genderRate: +sp.gender_rate, baby: sp.is_baby === "1",
    chain: +sp.evolution_chain_id,
  };
}
index.sort((a, b) => a.dex - b.dex || a.id - b.id);

// Cadena evolutiva como lista de etapas
const chainOut = {};
for (const [cid, list] of Object.entries(chains)) {
  chainOut[cid] = list.sort((a, b) => +a.order - +b.order).map((s) => ({
    dex: +s.id, name: speciesNames[s.id]?.name ?? s.identifier, from: s.evolves_from_species_id ? +s.evolves_from_species_id : null,
    how: evoBySpecies[s.id] ?? null,
  }));
}
// Formas por especie
const formsBySpecies = {};
for (const e of index) (formsBySpecies[e.dex] ??= []).push({ id: e.id, name: e.name });

for (const d of Object.values(details)) {
  d.evolution = chainOut[d.chain] ?? [];
  d.forms = formsBySpecies[d.dex] ?? [];
}

fs.writeFileSync(path.join(OUT, "pokedex-index.json"), JSON.stringify(index));
fs.writeFileSync(path.join(OUT, "pokedex-details.json"), JSON.stringify(details));
console.log(`Pokémon: ${index.length} (especies: ${Object.keys(species).length}), tipos: ${types.length}`);
