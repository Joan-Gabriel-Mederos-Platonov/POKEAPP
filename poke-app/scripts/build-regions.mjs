// Genera src/data/regional-dex.json con la Pokédex regional de cada región.
// Uso: node scripts/build-regions.mjs <carpeta con los CSV de PokeAPI>
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) { console.error("Falta la carpeta de los CSV"); process.exit(1); }
const csv = (f) => {
  const [head, ...rows] = fs.readFileSync(path.join(dir, f), "utf8").trim().split(/\r?\n/);
  const keys = head.split(",");
  return rows.map((r) => Object.fromEntries(r.split(",").map((v, i) => [keys[i], v])));
};

// Para cada región: las Pokédex que se muestran (la más completa de cada juego), con su nombre.
const DEXES = {
  kanto: [[2, "Kanto"]],
  johto: [[7, "Johto (HeartGold y SoulSilver)"]],
  hoenn: [[15, "Hoenn (Rubí Omega y Zafiro Alfa)"]],
  sinnoh: [[6, "Sinnoh (Platino)"]],
  teselia: [[9, "Teselia (Negro 2 y Blanco 2)"]],
  kalos: [[12, "Kalos Centro"], [13, "Kalos Costa"], [14, "Kalos Montaña"]],
  alola: [[21, "Alola (Ultrasol y Ultraluna)"]],
  galar: [[27, "Galar"], [28, "Isla de la Armadura"], [29, "Corona Nevada"]],
  hisui: [[30, "Hisui"]],
  paldea: [[31, "Paldea"], [32, "Noroteo"], [33, "Arándano"]],
};

const nums = csv("pokemon_dex_numbers.csv");
const out = {};
for (const [region, list] of Object.entries(DEXES)) {
  out[region] = list.map(([id, name]) => ({
    name,
    ids: nums.filter((r) => +r.pokedex_id === id).sort((a, b) => a.pokedex_number - b.pokedex_number).map((r) => +r.species_id),
  }));
}
fs.writeFileSync("src/data/regional-dex.json", JSON.stringify(out));
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.map((d) => d.ids.length).join("+")}`).join(" · "));
