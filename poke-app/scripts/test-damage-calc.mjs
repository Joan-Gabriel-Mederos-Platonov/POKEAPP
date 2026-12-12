// Poke KBT · scripts/test-damage-calc.mjs
// Batería de casos: compara runCalc (adaptador de la web + @smogon/calc) con la fórmula de daño de la 9ª gen
// escrita a mano e independiente. Uso: node scripts/test-damage-calc.mjs   (Node 22.18+)
import { createRequire } from "node:module";
import { runCalc } from "../src/lib/damage-calc.ts";
const calc = createRequire(import.meta.url)("@smogon/calc");

const NAT = { Adamant: { atk: 1.1, spa: 0.9 }, Timid: { spe: 1.1, atk: 0.9 }, Modest: { spa: 1.1, atk: 0.9 }, Bold: { def: 1.1, atk: 0.9 }, Serious: {} };
const SPECIES = { Garchomp: [108, 130, 95, 80, 85, 102], Heatran: [91, 90, 106, 130, 106, 77], Charizard: [78, 84, 78, 109, 85, 100], Venusaur: [80, 82, 83, 100, 100, 80], Salamence: [95, 135, 80, 110, 80, 100] };
const KEYS = ["hp", "atk", "def", "spa", "spd", "spe"];
const stat = (sp, i, ev, nat, lv = 100) => {
  const b = SPECIES[sp][i], base = Math.floor(((2 * b + 31 + Math.floor(ev / 4)) * lv) / 100);
  return i === 0 ? base + lv + 10 : Math.floor((base + 5) * (NAT[nat][KEYS[i]] ?? 1));
};
const pokeRound = (n) => (n % 1 > 0.5 ? Math.ceil(n) : Math.floor(n));
const mod = (x, m) => pokeRound((x * Math.round(m * 4096)) / 4096);

// Fórmula: base → clima → crítico → aleatorio (85..100) → STAB → tipo → quemadura → pantalla
function expected({ lv = 100, power, A, D, weather = 1, crit = false, stab = 1, eff = 1, burn = false, screen = 1 }) {
  let d = Math.floor(Math.floor((Math.floor((2 * lv) / 5 + 2) * power * A) / D) / 50) + 2;
  if (weather !== 1) d = mod(d, weather);
  if (crit) d = mod(d, 1.5);
  const rolls = [];
  for (let r = 85; r <= 100; r++) {
    let x = Math.floor((d * r) / 100);
    if (stab !== 1) x = mod(x, stab);
    x = Math.floor(x * eff);
    if (burn) x = mod(x, 0.5);
    if (screen !== 1) x = mod(x, screen);
    rolls.push(Math.max(1, x));
  }
  return [rolls[0], rolls[15]];
}

const base = (species, nature, evs, extra = {}) => ({ species, level: 100, nature, evs, ivs: [31, 31, 31, 31, 31, 31], item: "", ability: "", status: "", boosts: [0, 0, 0, 0, 0], tera: "", hpPct: 100, abilityOn: false, ...extra });
const F = { doubles: false, weather: "", terrain: "", gravity: false, reflect: false, lightScreen: false, auroraVeil: false, helpingHand: false, friendGuard: false, tailwind: false, protect: false, crit: false };

const cases = [
  { name: "Terremoto Garchomp (252 Atq Firme) vs Heatran 0/0 (x4 y STAB)",
    a: base("Garchomp", "Adamant", [0, 252, 0, 0, 0, 0], { ability: "Rough Skin" }), d: base("Heatran", "Serious", [0, 0, 0, 0, 0, 0], { ability: "Flash Fire" }), move: "Earthquake", f: F,
    exp: () => expected({ power: 100, A: stat("Garchomp", 1, 252, "Adamant"), D: stat("Heatran", 2, 0, "Serious"), stab: 1.5, eff: 4 }) },
  { name: "Lanzallamas Charizard Miedosa 252 AtEsp vs Venusaur 252 PS, sol",
    a: base("Charizard", "Timid", [0, 0, 0, 252, 0, 252], { ability: "Blaze" }), d: base("Venusaur", "Serious", [252, 0, 0, 0, 0, 0], { ability: "Overgrow" }), move: "Flamethrower", f: { ...F, weather: "Sun" },
    exp: () => expected({ power: 90, A: stat("Charizard", 3, 252, "Timid"), D: stat("Venusaur", 4, 0, "Serious"), weather: 1.5, stab: 1.5, eff: 2 }) },
  { name: "Terremoto con quemadura vs Heatran",
    a: base("Garchomp", "Adamant", [0, 252, 0, 0, 0, 0], { ability: "Rough Skin", status: "brn" }), d: base("Heatran", "Serious", [0, 0, 0, 0, 0, 0], { ability: "Flash Fire" }), move: "Earthquake", f: F,
    exp: () => expected({ power: 100, A: stat("Garchomp", 1, 252, "Adamant"), D: stat("Heatran", 2, 0, "Serious"), stab: 1.5, eff: 4, burn: true }) },
  { name: "Garra Dragón vs Salamence con Pantalla Luz/Reflejo (singles x0,5)",
    a: base("Garchomp", "Adamant", [0, 252, 0, 0, 0, 0], { ability: "Rough Skin" }), d: base("Salamence", "Bold", [252, 0, 252, 0, 0, 0], { ability: "Intimidate" }), move: "Dragon Claw", f: { ...F, reflect: true },
    exp: () => expected({ power: 80, A: stat("Garchomp", 1, 252, "Adamant"), D: stat("Salamence", 2, 252, "Bold"), stab: 1.5, eff: 2, screen: 0.5 }) },
  { name: "Terremoto crítico vs Heatran",
    a: base("Garchomp", "Adamant", [0, 252, 0, 0, 0, 0], { ability: "Rough Skin" }), d: base("Heatran", "Serious", [0, 0, 0, 0, 0, 0], { ability: "Flash Fire" }), move: "Earthquake", f: { ...F, crit: true },
    exp: () => expected({ power: 100, A: stat("Garchomp", 1, 252, "Adamant"), D: stat("Heatran", 2, 0, "Serious"), stab: 1.5, eff: 4, crit: true }) },
  { name: "Teracristalización Tierra en Garchomp (STAB x2)",
    a: base("Garchomp", "Adamant", [0, 252, 0, 0, 0, 0], { ability: "Rough Skin", tera: "Ground" }), d: base("Heatran", "Serious", [0, 0, 0, 0, 0, 0], { ability: "Flash Fire" }), move: "Earthquake", f: F,
    exp: () => expected({ power: 100, A: stat("Garchomp", 1, 252, "Adamant"), D: stat("Heatran", 2, 0, "Serious"), stab: 2, eff: 4 }) },
];

let fail = 0;
for (const c of cases) {
  const [r] = runCalc(calc, c.a, c.d, [c.move], c.f);
  const [emin, emax] = c.exp();
  const ok = r.ok && r.min === emin && r.max === emax;
  if (!ok) fail++;
  console.log(`${ok ? "OK  " : "FALLA"} ${c.name}: web ${r.min}-${r.max} (${r.minPct}-${r.maxPct}%) · fórmula ${emin}-${emax} · ${r.koText}${r.error ? " · " + r.error : ""}`);
}
// Comprobaciones de comportamiento
const [h] = runCalc(calc, cases[0].a, cases[0].d, ["Earthquake"], { ...F, doubles: true });
const [s] = runCalc(calc, cases[0].a, cases[0].d, ["Earthquake"], F);
const t1 = h.max === s.max; // Terremoto es de varios objetivos: en dobles baja x0,75
console.log(`${!t1 ? "OK  " : "FALLA"} Terremoto en dobles pega menos que en singles (${h.max} < ${s.max})`); if (t1) fail++;
const [bad] = runCalc(calc, cases[0].a, cases[0].d, ["Movimientoinventado"], F);
console.log(`${!bad.ok ? "OK  " : "FALLA"} Un movimiento desconocido devuelve error en vez de romper`); if (bad.ok) fail++;
console.log(fail ? `\n${fail} caso(s) fallan.` : "\nTodos los casos coinciden.");
process.exit(fail ? 1 : 0);
