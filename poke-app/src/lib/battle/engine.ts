// Poke KBT · src/lib/battle/engine.ts
// Combate contra la IA en el navegador con el motor de Pokémon Showdown (@pkmn/sim, licencia MIT).
// El jugador es p1; la IA es p2 y decide leyendo el estado real del combate.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { genRandomTeam } from "./genteam";

export type Difficulty = "easy" | "normal" | "hard";
/** Opciones del rival: nº de Pokémon (0 = igual que el tuyo / 6) y nivel (0 = el de Random Battle / 100). */
export type AiOptions = { size?: number; level?: number; gen?: number; /** Combate doble (2 contra 2). */ doubles?: boolean; /** Dobles estilo VGC: se llevan 4 de 6 Pokémon y se juega a nivel 50. */ vgc?: boolean };
export type BattleSetup = ({ mode: "random" } | { mode: "team"; team: string }) & AiOptions;
export type Engine = { choose: (choice: string) => void; stop: () => void };

const AI_NAME = "IA de Poke KBT";

export async function startBattle(setup: BattleSetup, playerName: string, difficulty: Difficulty, onChunk: (chunk: string) => void): Promise<Engine> {
  const { BattleStreams, Teams, Dex } = await import("@pkmn/sim");
  const { TeamGenerators } = await import("@pkmn/randoms");
  Teams.setGeneratorFactory(TeamGenerators);

  const stream = new BattleStreams.BattleStream();
  const players = BattleStreams.getPlayerStreams(stream);
  const dbl = !!setup.doubles;
  const rand = dbl ? "gen9randomdoublesbattle" : "gen9randombattle";
  let format = rand;
  let p1: any = { name: playerName };
  let p2: any = { name: AI_NAME };
  const clampSize = (n: number) => Math.max(1, Math.min(6, n));
  if (setup.mode === "team") {
    format = dbl ? `gen9doublescustomgame${setup.vgc ? "@@@Picked Team Size = 4" : ""}` : "gen9customgame";
    const mine = Teams.import(setup.team);
    if (!mine?.length) throw new Error("Equipo vacío");
    if (dbl && mine.length < 2) throw new Error("En dobles hacen falta al menos 2 Pokémon");
    const ai = setup.gen ? genRandomTeam(Teams, Dex, setup.gen, clampSize(setup.size || mine.length)) : Teams.generate(rand);
    for (const s of ai) s.level = setup.level || (setup.vgc ? 50 : 100);
    if (setup.vgc) for (const s of mine) s.level = Math.min(s.level || 100, 50);
    p1 = { ...p1, team: Teams.pack(mine) };
    p2 = { ...p2, team: Teams.pack(ai.slice(0, clampSize(setup.size || mine.length))) };
  } else if ((setup.size && setup.size < 6) || setup.level || setup.gen) {
    // Random Battle con menos Pokémon o con otro nivel: ambos equipos se generan al azar y se recortan
    format = dbl ? "gen9doublescustomgame" : "gen9customgame";
    const size = Math.max(dbl ? 2 : 1, clampSize(setup.size || 6));
    const mk = () => { const t = setup.gen ? genRandomTeam(Teams, Dex, setup.gen, size) : Teams.generate(rand).slice(0, size); if (setup.level) for (const s of t) s.level = setup.level; return Teams.pack(t); };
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

const WEATHER_MOVE: Record<string, string> = { sunnyday: "sunnyday", raindance: "raindance", sandstorm: "sandstorm", snowscape: "snowscape", hail: "hail", chillyreception: "snowscape" };
const BLAST = new Set(["explosion", "selfdestruct", "mistyexplosion", "memento", "finalgambit", "healingwish", "lunardance"]);

/** Jugadas que no tienen sentido ahora mismo (ya hechas, sin efecto…). Devuelve una nota fija o null si no se aplica. */
function pointless(battle: any, me: any, foe: any, mv: any): number | null {
  const hp = me.hp / me.maxhp;
  const id: string = mv.id;
  if ((id === "fakeout" || id === "firstimpression") && (me.activeTurns ?? 0) > 1) return 0;
  if (BLAST.has(id)) return hp < 0.3 ? 90 : 0;
  if (id === "dreameater") return foe?.status === "slp" ? null : 0;
  if (id === "sleeptalk" || id === "snore") return me.status === "slp" ? 90 : 0;
  if (id === "rest") return hp < 0.5 && !me.status ? 100 : hp < 0.35 ? 60 : 0;
  if (WEATHER_MOVE[id]) return battle.field.weather === WEATHER_MOVE[id] ? 0 : 40;
  if (id === "trickroom") return battle.field.pseudoWeather?.trickroom ? 0 : 30;
  if (id === "reflect" || id === "lightscreen") return me.side.sideConditions[id] ? 0 : 50;
  if (id === "auroraveil") return !me.side.sideConditions.auroraveil && ["snowscape", "hail"].includes(battle.field.weather) ? 60 : 0;
  if (id === "tailwind") return me.side.sideConditions.tailwind ? 0 : 45;
  if (id === "leechseed") return foe && !foe.volatiles.leechseed && !foe.hasType("Grass") ? 50 : 0;
  if (id === "substitute") return me.volatiles.substitute || hp < 0.26 ? 0 : 28;
  if (id === "protect" || id === "detect" || id === "spikyshield" || id === "kingsshield" || id === "banefulbunker") return me.volatiles.stall ? 0 : 15;
  if (id === "taunt" || id === "encore" || id === "torment") return foe?.volatiles[id] ? 0 : 30;
  if (id === "yawn") return foe && !foe.status && !foe.volatiles.yawn ? 45 : 0;
  if (id === "perishsong" || id === "destinybond") return 12;
  return null;
}

function moveScore(battle: any, me: any, foe: any, id: string): number {
  const mv = battle.dex.moves.get(id);
  const hp = me.hp / me.maxhp;
  const fixed = pointless(battle, me, foe, mv);
  if (fixed !== null) return fixed;
  if (mv.category === "Status") {
    if (RECOVER.has(mv.id)) return hp < 0.45 ? 160 : hp < 0.7 ? 60 : 5;
    if (SETUP.has(mv.id)) return hp > 0.7 && (me.boosts.atk ?? 0) + (me.boosts.spa ?? 0) < 2 ? 75 : 10;
    if (HAZARD.has(mv.id)) {
      const cond = mv.id === "stealthrock" ? "stealthrock" : mv.id;
      return me.side.foe.sideConditions[cond] ? 0 : 70;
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

function bestSwitch(req: any, battle: any, foe: any = battle.p1.active[0], taken?: Set<number>): number {
  let best = -1, bestScore = -Infinity;
  req.side.pokemon.forEach((p: any, i: number) => {
    if (p.active || p.condition.endsWith(" fnt") || taken?.has(i + 1)) return;
    const mon = battle[req.side.id].pokemon[i];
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
  if (battle.gameType === "doubles") return aiChooseDoubles(req, battle, difficulty);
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

function randomSwitch(req: any, taken?: Set<number>): number {
  const opts = req.side.pokemon.map((p: any, i: number) => (!p.active && !p.condition.endsWith(" fnt") && !taken?.has(i + 1) ? i + 1 : 0)).filter(Boolean);
  return opts.length ? opts[Math.floor(Math.random() * opts.length)] : 0;
}

// ——— IA en dobles ———
const TARGETED = new Set(["normal", "any", "adjacentFoe"]);
const alive = (m: any) => !!m && !m.fainted && m.hp > 0;

/** Valora una jugada de un Pokémon en dobles: devuelve la nota y el objetivo (posición de Showdown) si hace falta elegir. */
function scoreDoubles(battle: any, me: any, i: number, foes: { m: any; j: number }[], ally: any, id: string, target: string, hard: boolean): { score: number; loc?: number } {
  const mv = battle.dex.moves.get(id);
  const fx = (f: any) => moveScore(battle, me, f, id) + (hard ? koBonus(battle, me, f, id) : 0);
  if (!foes.length) return { score: 1 };
  if (target === "allAdjacentFoes") return { score: foes.reduce((a, f) => a + fx(f.m), 0) * (mv.category === "Status" ? 0.7 : 0.8) };
  if (target === "allAdjacent") {
    const hurtAlly = alive(ally) && mv.category !== "Status" ? moveScore(battle, me, ally, id) : 0;
    return { score: foes.reduce((a, f) => a + fx(f.m), 0) * 0.8 - hurtAlly * 1.1 };
  }
  if (target === "adjacentAlly") return alive(ally) ? { score: 28, loc: -(1 - i + 1) } : { score: -1 };
  if (target === "adjacentAllyOrSelf") return { score: alive(ally) ? 25 : 18, loc: alive(ally) ? -(1 - i + 1) : -(i + 1) };
  if (TARGETED.has(target)) {
    let best = { score: -Infinity, loc: foes[0].j + 1 };
    for (const f of foes) { const sc = fx(f.m); if (sc > best.score) best = { score: sc, loc: f.j + 1 }; }
    return best;
  }
  return { score: fx(foes[0].m) };
}

/** Elige las órdenes de los dos Pokémon de la IA ("move 1 2, switch 3"). */
export function aiChooseDoubles(req: any, battle: any, difficulty: Difficulty): string {
  if (req.teamPreview) return "default";
  const side = battle[req.side.id];
  const n: number = req.active?.length ?? req.forceSwitch?.length ?? 2;
  const hard = difficulty === "hard";
  const picks: string[] = [];
  const taken = new Set<number>();
  const foes = side.foe.active.map((m: any, j: number) => ({ m, j })).filter((x: any) => alive(x.m));
  const lead = foes.length ? foes.reduce((a: any, b: any) => (b.m.hp > a.m.hp ? b : a)).m : undefined;
  let tera = false;
  for (let i = 0; i < n; i++) {
    const info = req.side.pokemon[i];
    if (req.forceSwitch) {
      if (req.forceSwitch[i] && info?.reviving) { // Retorno vital: hay que elegir a quién revivir
        const k = req.side.pokemon.findIndex((p: any, idx: number) => p.condition.endsWith(" fnt") && !taken.has(idx + 1));
        if (k >= 0) { taken.add(k + 1); picks.push(`switch ${k + 1}`); } else picks.push("pass");
        continue;
      }
      const reserves = req.side.pokemon.some((p: any, k: number) => !p.active && !p.condition.endsWith(" fnt") && !taken.has(k + 1));
      if (!req.forceSwitch[i] || !reserves) { picks.push("pass"); continue; }
      const sw = difficulty === "easy" ? randomSwitch(req, taken) : bestSwitch(req, battle, lead, taken);
      if (sw <= 0) { picks.push("pass"); continue; }
      taken.add(sw); picks.push(`switch ${sw}`);
      continue;
    }
    if (!info || info.condition.endsWith(" fnt")) { picks.push("pass"); continue; }
    const act = req.active[i];
    const me = side.active[i];
    const ally = side.active[1 - i];
    const usable = act.moves.map((m: any, k: number) => ({ ...m, slot: k + 1 })).filter((m: any) => !m.disabled && (m.pp === undefined || m.pp > 0));
    if (!usable.length) { picks.push("default"); continue; }
    const withTarget = (m: any, loc?: number) => {
      let out = `move ${m.slot}`;
      let useTera = false;
      if (!tera && act.canTerastallize && difficulty !== "easy") {
        const mv = battle.dex.moves.get(m.id);
        if ((mv.type === me.teraType && mv.category !== "Status") || me.hp / me.maxhp < 0.35) { useTera = true; tera = true; }
      }
      if (["normal", "any", "adjacentFoe", "adjacentAlly", "adjacentAllyOrSelf"].includes(m.target)) {
        let l = loc;
        if (l === undefined) l = m.target === "adjacentAlly" ? -(1 - i + 1) : m.target === "adjacentAllyOrSelf" ? -(i + 1) : (foes[0]?.j ?? 0) + 1;
        out += ` ${l}`;
      }
      return useTera ? `${out} terastallize` : out; // en Showdown el objetivo va antes de "terastallize"
    };
    if (difficulty === "easy") {
      const ok = usable.filter((m: any) => m.target !== "adjacentAlly" || alive(ally));
      const m = ok[Math.floor(Math.random() * ok.length)] ?? usable[0];
      const f = foes.length ? foes[Math.floor(Math.random() * foes.length)] : null;
      picks.push(withTarget(m, TARGETED.has(m.target) && f ? f.j + 1 : undefined));
      continue;
    }
    const noise = () => (hard ? 0.97 + Math.random() * 0.06 : 0.85 + Math.random() * 0.3);
    const scored = usable.map((m: any) => { const r = scoreDoubles(battle, me, i, foes, ally, m.id, m.target, hard); return { m, score: r.score * noise(), loc: r.loc }; });
    scored.sort((a: any, b: any) => b.score - a.score);
    const best = scored[0];
    const canSwitch = !act.trapped && !act.maybeTrapped && req.side.pokemon.some((p: any, k: number) => !p.active && !p.condition.endsWith(" fnt") && !taken.has(k + 1));
    const threatened = hard && lead ? foeThreat(battle, me, lead) >= 0.6 && best.score < 120 : false;
    if (canSwitch && ((best.score < (hard ? 35 : 25) && Math.random() < (hard ? 0.8 : 0.6)) || (threatened && Math.random() < 0.4))) {
      const sw = bestSwitch(req, battle, lead, taken);
      if (sw > 0) { taken.add(sw); picks.push(`switch ${sw}`); continue; }
    }
    picks.push(withTarget(best.m, best.loc));
  }
  return picks.join(", ");
}
