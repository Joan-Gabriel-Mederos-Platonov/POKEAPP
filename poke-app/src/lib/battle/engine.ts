// Poke KBT · src/lib/battle/engine.ts
// Combate contra la IA en el navegador con el motor de Pokémon Showdown (@pkmn/sim, licencia MIT).
// El jugador es p1; la IA es p2 y decide leyendo el estado real del combate.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { genRandomTeam } from "./genteam";

export type Difficulty = "easy" | "normal" | "hard";
/** Opciones del rival: nº de Pokémon (0 = igual que el tuyo / 6) y nivel (0 = el de Random Battle / 100). */
export type AiOptions = { size?: number; level?: number; gen?: number };
export type BattleSetup = ({ mode: "random" } | { mode: "team"; team: string }) & AiOptions;
export type Engine = { choose: (choice: string) => void; stop: () => void };

const AI_NAME = "IA de Poke KBT";

export async function startBattle(setup: BattleSetup, playerName: string, difficulty: Difficulty, onChunk: (chunk: string) => void): Promise<Engine> {
  const { BattleStreams, Teams, Dex } = await import("@pkmn/sim");
  const { TeamGenerators } = await import("@pkmn/randoms");
  Teams.setGeneratorFactory(TeamGenerators);

  const stream = new BattleStreams.BattleStream();
  const players = BattleStreams.getPlayerStreams(stream);
  let format = "gen9randombattle";
  let p1: any = { name: playerName };
  let p2: any = { name: AI_NAME };
  const clampSize = (n: number) => Math.max(1, Math.min(6, n));
  if (setup.mode === "team") {
    format = "gen9customgame";
    const mine = Teams.import(setup.team);
    if (!mine?.length) throw new Error("Equipo vacío");
    const ai = setup.gen ? genRandomTeam(Teams, Dex, setup.gen, clampSize(setup.size || mine.length)) : Teams.generate("gen9randombattle");
    for (const s of ai) s.level = setup.level || 100;
    p1 = { ...p1, team: Teams.pack(mine) };
    p2 = { ...p2, team: Teams.pack(ai.slice(0, clampSize(setup.size || mine.length))) };
  } else if ((setup.size && setup.size < 6) || setup.level || setup.gen) {
    // Random Battle con menos Pokémon o con otro nivel: ambos equipos se generan al azar y se recortan
    format = "gen9customgame";
    const size = clampSize(setup.size || 6);
    const mk = () => { const t = setup.gen ? genRandomTeam(Teams, Dex, setup.gen, size) : Teams.generate("gen9randombattle").slice(0, size); if (setup.level) for (const s of t) s.level = setup.level; return Teams.pack(t); };
    p1 = { ...p1, team: mk() };
    p2 = { ...p2, team: mk() };
  }

  let stopped = false;
  (async () => { for await (const chunk of players.p1) { if (stopped) break; onChunk(chunk); } })();
  (async () => {
    for await (const chunk of players.p2) {
      if (stopped) break;
      for (const line of chunk.split("\n")) {
        if (line.startsWith("|error|")) { setTimeout(() => { if (!stopped) players.p2.write("default"); }, 0); continue; }
        if (!line.startsWith("|request|")) continue;
        const req = JSON.parse(line.slice(9) || "null");
        if (!req || req.wait) continue;
        setTimeout(() => { if (!stopped) players.p2.write(safeChoose(req, (stream as any).battle, difficulty)); }, 350);
      }
    }
  })();
  players.omniscient.write(`>start ${JSON.stringify({ formatid: format })}\n>player p1 ${JSON.stringify(p1)}\n>player p2 ${JSON.stringify(p2)}`);
  return {
    choose: (c) => { if (!stopped) players.p1.write(c); },
    stop: () => { stopped = true; try { (stream as any).destroy?.(); } catch { /* ya cerrado */ } },
  };
}

// ——— IA ———

function effectiveness(battle: any, type: string, target: any): number {
  if (!target || target.fainted) return 1;
  const types: string[] = target.getTypes();
  if (!battle.dex.getImmunity(type, types)) return 0;
  if (type === "Ground" && !target.isGrounded()) return 0;
  const ab = target.getAbility()?.id;
  if ((ab === "flashfire" && type === "Fire") || ((ab === "waterabsorb" || ab === "stormdrain" || ab === "dryskin") && type === "Water") ||
      ((ab === "voltabsorb" || ab === "lightningrod" || ab === "motordrive") && type === "Electric") || (ab === "sapsipper" && type === "Grass") ||
      (ab === "eartheater" && type === "Ground") || (ab === "wellbakedbody" && type === "Fire")) return 0;
  return 2 ** battle.dex.getEffectiveness(type, types);
}

const SETUP = new Set(["swordsdance", "nastyplot", "dragondance", "calmmind", "bulkup", "quiverdance", "shellsmash", "irondefense", "agility", "coil", "shiftgear", "victorydance", "tidyup"]);
const HAZARD = new Set(["stealthrock", "spikes", "toxicspikes", "stickyweb"]);
const RECOVER = new Set(["recover", "roost", "softboiled", "slackoff", "moonlight", "morningsun", "synthesis", "shoreup", "milkdrink", "strengthsap"]);

function moveScore(battle: any, me: any, foe: any, id: string): number {
  const mv = battle.dex.moves.get(id);
  const hp = me.hp / me.maxhp;
  if (mv.category === "Status") {
    if (RECOVER.has(mv.id)) return hp < 0.45 ? 160 : hp < 0.7 ? 60 : 5;
    if (SETUP.has(mv.id)) return hp > 0.7 && (me.boosts.atk ?? 0) + (me.boosts.spa ?? 0) < 2 ? 75 : 10;
    if (HAZARD.has(mv.id)) {
      const cond = mv.id === "stealthrock" ? "stealthrock" : mv.id;
      return battle.p1.sideConditions[cond] ? 0 : 70;
    }
    if (mv.status && foe && !foe.status && effectiveness(battle, mv.type, foe) > 0) {
      if (mv.status === "brn" && foe.hasType("Fire")) return 0;
      if ((mv.status === "tox" || mv.status === "psn") && (foe.hasType("Poison") || foe.hasType("Steel"))) return 0;
      if (mv.status === "par" && foe.hasType("Electric")) return 0;
      return 55;
    }
    if (mv.id === "protect" || mv.id === "detect") return 15;
    return 20;
  }
  const eff = effectiveness(battle, mv.type, foe);
  const stab = me.hasType(mv.type) ? 1.5 : 1;
  const acc = mv.accuracy === true ? 1 : mv.accuracy / 100;
  const power = mv.basePower || (mv.damage || mv.ohko ? 60 : 50);
  const attack = (mv.category === "Physical" ? me.storedStats?.atk : me.storedStats?.spa) || 200;
  const priority = mv.priority > 0 && foe && foe.hp / foe.maxhp < 0.25 ? 1.6 : 1;
  return power * eff * stab * acc * (attack / 250) * priority;
}

function bestSwitch(req: any, battle: any): number {
  const foe = battle.p1.active[0];
  let best = -1, bestScore = -Infinity;
  req.side.pokemon.forEach((p: any, i: number) => {
    if (p.active || p.condition.endsWith(" fnt")) return;
    const mon = battle.p2.pokemon[i];
    let score = 0;
    if (foe && mon) {
      score += Math.max(0, ...mon.moveSlots.map((m: any) => {
        const mv = battle.dex.moves.get(m.id);
        return mv.category === "Status" ? 0 : effectiveness(battle, mv.type, foe) * (mon.hasType(mv.type) ? 1.5 : 1);
      }));
      for (const t of foe.getTypes()) score -= effectiveness(battle, t, mon) * 0.8;
      score += mon.hp / mon.maxhp;
    }
    score += Math.random() * 0.3;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best + 1;
}

function safeChoose(req: any, battle: any, difficulty: Difficulty): string {
  try { return aiChoose(req, battle, difficulty); } catch (e) { console.error(e); return "default"; }
}

export function aiChoose(req: any, battle: any, difficulty: Difficulty): string {
  if (req.teamPreview) return "default";
  if (req.forceSwitch) {
    const n = difficulty === "easy" ? randomSwitch(req) : bestSwitch(req, battle);
    return n > 0 ? `switch ${n}` : "pass";
  }
  if (!req.active) return "default";
  const act = req.active[0];
  const usable = act.moves.map((m: any, i: number) => ({ ...m, slot: i + 1 })).filter((m: any) => !m.disabled && (m.pp === undefined || m.pp > 0));
  if (!usable.length) return "move 1";
  if (difficulty === "easy") return `move ${usable[Math.floor(Math.random() * usable.length)].slot}`;

  const me = battle.p2.active[0];
  const foe = battle.p1.active[0];
  const hard = difficulty === "hard";
  const noise = hard ? 0.97 + Math.random() * 0.06 : 0.85 + Math.random() * 0.3;
  const scored = usable.map((m: any) => {
    let score = moveScore(battle, me, foe, m.id) * noise;
    if (hard && foe) score += koBonus(battle, me, foe, m.id);
    return { slot: m.slot, id: m.id, score };
  });
  scored.sort((a: any, b: any) => b.score - a.score);
  const best = scored[0];

  // Cambiar si no hace nada útil y hay alguien mejor en el banquillo
  const canSwitch = !act.trapped && !act.maybeTrapped && req.side.pokemon.some((p: any) => !p.active && !p.condition.endsWith(" fnt"));
  const threatened = hard && foe ? foeThreat(battle, me, foe) >= 0.6 && best.score < 120 : false;
  if (canSwitch && ((best.score < (hard ? 35 : 25) && Math.random() < (hard ? 0.9 : 0.7)) || (threatened && Math.random() < 0.5))) {
    const n = bestSwitch(req, battle);
    if (n > 0) return `switch ${n}`;
  }
  let choice = `move ${best.slot}`;
  if (act.canTerastallize) {
    const mv = battle.dex.moves.get(best.id);
    const tera = me.teraType;
    if ((mv.type === tera && mv.category !== "Status") || me.hp / me.maxhp < 0.35) choice += " terastallize";
  }
  return choice;
}

/** Estimación de daño (fracción de la vida actual del objetivo) de un movimiento de ataque. */
function dmgFrac(battle: any, user: any, target: any, id: string): number {
  const mv = battle.dex.moves.get(id);
  if (mv.category === "Status" || !mv.basePower) return 0;
  const phys = mv.category === "Physical";
  const atk = (phys ? user.storedStats?.atk : user.storedStats?.spa) || 150;
  const def = (phys ? target.storedStats?.def : target.storedStats?.spd) || 150;
  const eff = effectiveness(battle, mv.type, target);
  const base = ((2 * (user.level || 100)) / 5 + 2) * mv.basePower * (atk / def) / 50 + 2;
  const acc = mv.accuracy === true ? 1 : mv.accuracy / 100;
  return (base * eff * (user.hasType(mv.type) ? 1.5 : 1) * 0.925 * acc) / Math.max(1, target.hp);
}
/** Gran premio a un movimiento que puede rematar al rival (y más si tiene prioridad o si la IA es más lenta). */
function koBonus(battle: any, me: any, foe: any, id: string): number {
  const f = dmgFrac(battle, me, foe, id);
  if (f < 1) return 0;
  const mv = battle.dex.moves.get(id);
  return 120 + (mv.priority > 0 ? 60 : 0);
}
/** Mayor daño (fracción de la vida de la IA) que puede hacerle el rival con sus movimientos conocidos. */
function foeThreat(battle: any, me: any, foe: any): number {
  return Math.max(0, ...foe.moveSlots.map((m: any) => dmgFrac(battle, foe, me, m.id)));
}

function randomSwitch(req: any): number {
  const opts = req.side.pokemon.map((p: any, i: number) => (!p.active && !p.condition.endsWith(" fnt") ? i + 1 : 0)).filter(Boolean);
  return opts.length ? opts[Math.floor(Math.random() * opts.length)] : 0;
}
