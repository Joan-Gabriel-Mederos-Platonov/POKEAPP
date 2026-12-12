// Poke KBT · src/lib/damage-calc.ts
// Adaptador entre los datos de la web (nombres en inglés de Showdown) y @smogon/calc.
// Sin importaciones de la web para poder probarlo desde scripts/test-damage-calc.mjs.
// @smogon/calc se carga bajo demanda (import dinámico) solo en la página de la calculadora.

export type CalcModule = typeof import("@smogon/calc");

export type Combatant = {
  species: string;          // nombre inglés de Showdown (Garchomp)
  level: number;
  nature: string;           // inglés con mayúscula (Adamant)
  evs: number[];            // PS, Atq, Def, AtEsp, DefEsp, Vel
  ivs: number[];
  item: string;             // nombre inglés o ""
  ability: string;
  status: "" | "brn" | "par" | "psn" | "tox" | "slp" | "frz";
  boosts: number[];         // Atq, Def, AtEsp, DefEsp, Vel (-6..6)
  tera: string;             // "" o tipo inglés con mayúscula (Fire, Stellar…)
  hpPct: number;            // 1..100
  abilityOn: boolean;
};

export type FieldInput = {
  doubles: boolean;
  weather: "" | "Sun" | "Rain" | "Sand" | "Snow" | "Harsh Sunshine" | "Heavy Rain" | "Strong Winds";
  terrain: "" | "Electric" | "Grassy" | "Misty" | "Psychic";
  gravity: boolean;
  reflect: boolean; lightScreen: boolean; auroraVeil: boolean;
  helpingHand: boolean; friendGuard: boolean; tailwind: boolean; protect: boolean;
  crit: boolean;
};

export type MoveResult = {
  move: string;
  ok: boolean;
  error?: string;
  min: number; max: number;
  minPct: number; maxPct: number;
  defenderHp: number;
  rolls: number[];
  koText: string;
  koN: number;       // 0 = no hay KO posible
  koChance: number;  // 0..1 (para koN golpes)
  desc: string;
  status?: boolean;  // movimiento sin daño
};

const STATS = ["hp", "atk", "def", "spa", "spd", "spe"] as const;
const BOOST_KEYS = ["atk", "def", "spa", "spd", "spe"] as const;

function mkPokemon(calc: CalcModule, gen: ReturnType<CalcModule["Generations"]["get"]>, c: Combatant, doubles: boolean) {
  const evs: Record<string, number> = {}, ivs: Record<string, number> = {}, boosts: Record<string, number> = {};
  STATS.forEach((k, i) => { evs[k] = c.evs[i] ?? 0; ivs[k] = c.ivs[i] ?? 31; });
  BOOST_KEYS.forEach((k, i) => { boosts[k] = c.boosts[i] ?? 0; });
  const p = new calc.Pokemon(gen, c.species, {
    level: c.level, nature: c.nature || "Serious", evs, ivs, boosts,
    item: c.item || undefined, ability: c.ability || undefined,
    status: c.status || undefined,
    teraType: (c.tera || undefined) as never,
    abilityOn: c.abilityOn,
  });
  void doubles;
  p.originalCurHP = Math.max(1, Math.round((p.maxHP() * Math.min(100, Math.max(1, c.hpPct))) / 100));
  return p;
}

/** Calcula el daño de cada movimiento del atacante contra el defensor. */
export function runCalc(calc: CalcModule, attacker: Combatant, defender: Combatant, moves: string[], f: FieldInput): MoveResult[] {
  const gen = calc.Generations.get(9);
  const field = new calc.Field({
    gameType: f.doubles ? "Doubles" : "Singles",
    weather: f.weather || undefined,
    terrain: f.terrain || undefined,
    isGravity: f.gravity,
    attackerSide: { isHelpingHand: f.helpingHand, isTailwind: f.tailwind },
    defenderSide: { isReflect: f.reflect, isLightScreen: f.lightScreen, isAuroraVeil: f.auroraVeil, isFriendGuard: f.friendGuard, isProtected: f.protect },
  });
  const out: MoveResult[] = [];
  for (const name of moves) {
    const blank: MoveResult = { move: name, ok: false, min: 0, max: 0, minPct: 0, maxPct: 0, defenderHp: 0, rolls: [], koText: "", koN: 0, koChance: 0, desc: "" };
    try {
      const a = mkPokemon(calc, gen, attacker, f.doubles);
      const d = mkPokemon(calc, gen, defender, f.doubles);
      const m = new calc.Move(gen, name, { isCrit: f.crit });
      const r = calc.calculate(gen, a, d, m, field);
      const [min, max] = r.range();
      const hp = d.maxHP();
      const ko = r.kochance();
      const dmg = r.damage;
      const rolls = Array.isArray(dmg) ? (Array.isArray(dmg[0]) ? (dmg as number[][]).map((x) => x.reduce((s, y) => s + y, 0)) : (dmg as number[])) : [dmg as number];
      out.push({
        move: name, ok: true, min, max, defenderHp: hp,
        minPct: Math.round((min / hp) * 1000) / 10, maxPct: Math.round((max / hp) * 1000) / 10,
        rolls, koText: ko.text ?? "", koN: ko.n ?? 0, koChance: ko.chance ?? 0,
        desc: r.desc(), status: max === 0,
      });
    } catch (e) {
      out.push({ ...blank, error: e instanceof Error ? e.message : "No se pudo calcular." });
    }
  }
  return out;
}
