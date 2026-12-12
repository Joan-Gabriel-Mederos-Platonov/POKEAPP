// Poke KBT · src/lib/battle/server-sim.ts
// Combates entre miembros: el servidor guarda la lista de jugadas y vuelve a simular el combate entero
// con el motor de Showdown cada vez que alguien juega (así no hace falta un servidor encendido todo el rato).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { BattleStreams, Dex, Teams, TeamValidator } from "@pkmn/sim";
import { splitFormat } from "@/lib/gens";
import { genRandomTeam } from "./genteam";
import { TeamGenerators } from "@pkmn/randoms";

Teams.setGeneratorFactory(TeamGenerators);

export type SideId = "p1" | "p2";
export type SimOut = {
  log: string;                          // jugadas confirmadas + elecciones pendientes (lo que se guarda)
  view: Record<SideId, string>;         // lo que ve cada jugador (protocolo de Showdown)
  request: Record<SideId, string | null>;
  pending: SideId[];                    // quién ya ha elegido y espera al rival
  winner: SideId | "tie" | null;
  turn: number;
  error?: string;
};

const pendingOf = (log: string) => log.split("\n").filter((l) => l.startsWith("#pending ")).map((l) => l.slice(9));

async function run(log: string, action?: { side: SideId; choice: string } | { forcewin: SideId }): Promise<SimOut> {
  const stream = new BattleStreams.BattleStream({ keepAlive: true } as any);
  const players = BattleStreams.getPlayerStreams(stream);
  const read = async (s: any) => { let out = ""; for await (const c of s) out += c + "\n"; return out; };
  const views = Promise.all([read(players.p1), read(players.p2)]);

  const confirmed = log.split("\n").filter((l) => l.startsWith(">")).join("\n");
  let pending = pendingOf(log);
  stream.write(confirmed);
  const battle: any = (stream as any).battle;
  if (!battle) throw new Error("Combate sin empezar");
  for (const p of pending) { const [side, ...rest] = p.split(" "); battle.choose(side, rest.join(" ")); }
  battle.sendUpdates();

  let error: string | undefined;
  if (action && "forcewin" in action) {
    stream.write(`>forcewin ${action.forcewin}`);
    pending = [];
  } else if (action && !battle.ended) {
    const before = battle.inputLog.length;
    const ok = battle.choose(action.side, action.choice);
    battle.sendUpdates();
    if (!ok) error = battle.getSide(action.side).choice.error || "Esa jugada no vale.";
    else if (battle.inputLog.length > before) pending = [];
    else pending = [...pending.filter((p) => !p.startsWith(action.side + " ")), `${action.side} ${action.choice}`];
  }
  if (battle.inputLog.some((l: string) => l.startsWith(">forcewin") || l.startsWith(">forcetie")) || battle.ended) pending = [];
  const turn = battle.turn as number;
  const winner: SimOut["winner"] = battle.ended ? (battle.winner === battle.p1.name ? "p1" : battle.winner === battle.p2.name ? "p2" : "tie") : null;
  const inputLog = (battle.inputLog as string[]).filter((l) => !l.startsWith(">version"));
  stream.writeEnd();
  const [v1, v2] = await views;
  const lastReq = (v: string) => { const all = v.split("\n").filter((l) => l.startsWith("|request|")); const r = all.at(-1)?.slice(9) ?? ""; return r && !battle.ended ? r : null; };
  return {
    log: [...inputLog, ...pending.map((p) => `#pending ${p}`)].join("\n"),
    view: { p1: v1, p2: v2 },
    request: { p1: lastReq(v1), p2: lastReq(v2) },
    pending: pending.map((p) => p.split(" ")[0] as SideId),
    winner, turn, error,
  };
}

/** Empieza un combate nuevo. Los equipos van en texto de Showdown (vacío en Random Battle). */
export function startSim(format: string, p1: { name: string; team: string }, p2: { name: string; team: string }) {
  const seed = Array.from({ length: 4 }, () => Math.floor(Math.random() * 0x10000));
  const pack = (t: string) => (t ? Teams.pack(Teams.import(t)) : undefined);
  const { base, gen } = splitFormat(format);
  let formatid = base;
  let t1 = pack(p1.team), t2 = pack(p2.team);
  if (gen && (base === "gen9randombattle" || base === "gen9randomdoublesbattle")) {
    // Random Battle limitado a una generación: equipos al azar solo con esos Pokémon
    formatid = base === "gen9randombattle" ? "gen9customgame" : "gen9doublescustomgame";
    t1 = Teams.pack(genRandomTeam(Teams, Dex, gen, 6));
    t2 = Teams.pack(genRandomTeam(Teams, Dex, gen, 6));
  }
  const log = [
    `>start ${JSON.stringify({ formatid, seed })}`,
    `>player p1 ${JSON.stringify({ name: p1.name, team: t1 })}`,
    `>player p2 ${JSON.stringify({ name: p2.name, team: t2 })}`,
  ].join("\n");
  return run(log);
}
export const replaySim = (log: string) => run(log);
export const chooseSim = (log: string, side: SideId, choice: string) => run(log, { side, choice });
export const forfeitSim = (log: string, loser: SideId) => run(log, { forcewin: loser === "p1" ? "p2" : "p1" });

/** Comprueba un equipo para un formato. Devuelve los problemas (en inglés, como Showdown) o [] si es legal. */
export function validateTeam(format: string, text: string): string[] {
  const team = Teams.import(text);
  if (!team?.length) return ["El equipo está vacío."];
  const { base } = splitFormat(format);
  if (base === "gen9customgame" || base === "gen9doublescustomgame") return [];
  return TeamValidator.get(base).validateTeam(team) ?? [];
}
