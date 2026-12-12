// Prueba del motor: combates dobles IA contra IA. Uso: npx tsx scripts/sim-doubles.ts [n] [formato]
/* eslint-disable @typescript-eslint/no-explicit-any */
import { BattleStreams, Teams } from "@pkmn/sim";
import { TeamGenerators } from "@pkmn/randoms";
import { aiChooseDoubles, type Difficulty } from "../src/lib/battle/engine";

Teams.setGeneratorFactory(TeamGenerators);
const N = Number(process.argv[2] || 20);
const FORMAT = process.argv[3] || "gen9randomdoublesbattle";
const DIFFS: Difficulty[] = ["easy", "normal", "hard"];

async function one(k: number) {
  const stream = new BattleStreams.BattleStream();
  const players = BattleStreams.getPlayerStreams(stream);
  const diff = DIFFS[k % 3];
  let last = ""; let lastReq: any = null; let turns = 0, errors = 0, winner = "";
  const run = async (side: "p1" | "p2") => {
    for await (const chunk of players[side]) {
      for (const line of chunk.split("\n")) {
        if (line.startsWith("|error|")) { errors++; console.log(`  error ${side}: ${line} · pedido=${JSON.stringify({ fs: lastReq?.forceSwitch, act: lastReq?.active?.length, pk: lastReq?.side.pokemon.map((p: any) => `${p.active ? "A" : "-"}${p.condition}`) })} · jugada=${last} · activos=${JSON.stringify((stream as any).battle[side].active.map((m: any) => [m.name, m.fainted, m.switchFlag, m.hp]))} · ident=${JSON.stringify(lastReq?.side.pokemon.map((p: any) => p.ident))}`); players[side].write("default"); continue; }
        if (line.startsWith("|win|")) winner = line.slice(5);
        if (line.startsWith("|turn|")) turns = Number(line.slice(6));
        if (!line.startsWith("|request|")) continue;
        const req = JSON.parse(line.slice(9) || "null");
        if (!req || req.wait) continue;
        const choice = aiChooseDoubles(req, (stream as any).battle, diff); last = choice; lastReq = req;
        players[side].write(choice);
      }
    }
  };
  const teams = FORMAT.includes("random") ? [undefined, undefined] : [Teams.pack(Teams.generate("gen9randomdoublesbattle")), Teams.pack(Teams.generate("gen9randomdoublesbattle"))];
  const done = Promise.all([run("p1"), run("p2")]);
  players.omniscient.write(`>start ${JSON.stringify({ formatid: FORMAT })}\n>player p1 ${JSON.stringify({ name: "A", team: teams[0] })}\n>player p2 ${JSON.stringify({ name: "B", team: teams[1] })}`);
  await Promise.race([done, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 30000))]);
  return { diff, turns, errors, winner };
}

(async () => {
  let bad = 0;
  for (let k = 0; k < N; k++) {
    try {
      const r = await one(k);
      console.log(`#${k + 1} ${r.diff} turnos=${r.turns} errores=${r.errors} ganador=${r.winner || "?"}`);
      if (!r.winner) bad++;
    } catch (e) { bad++; console.log(`#${k + 1} FALLO`, (e as Error).message); }
  }
  console.log(bad ? `${bad} de ${N} con problemas` : `OK: ${N} combates sin fallos`);
  process.exit(bad ? 1 : 0);
})();
