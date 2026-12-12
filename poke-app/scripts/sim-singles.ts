// Prueba de la IA: combates individuales entre dificultades. Uso: npx tsx scripts/sim-singles.ts [n] [dificultadP1] [dificultadP2]
/* eslint-disable @typescript-eslint/no-explicit-any */
import { BattleStreams, Teams } from "@pkmn/sim";
import { TeamGenerators } from "@pkmn/randoms";
import { aiChoose, type Difficulty } from "../src/lib/battle/engine";

Teams.setGeneratorFactory(TeamGenerators);
const N = Number(process.argv[2] || 30);
const D1 = (process.argv[3] || "hard") as Difficulty, D2 = (process.argv[4] || "easy") as Difficulty;

async function one() {
  const stream = new BattleStreams.BattleStream();
  const players = BattleStreams.getPlayerStreams(stream);
  let winner = "", errors = 0;
  const run = async (side: "p1" | "p2", d: Difficulty) => {
    for await (const chunk of players[side]) for (const line of chunk.split("\n")) {
      if (line.startsWith("|win|")) winner = line.slice(5);
      if (line.startsWith("|error|")) { errors++; players[side].write("default"); continue; }
      if (!line.startsWith("|request|")) continue;
      const req = JSON.parse(line.slice(9) || "null");
      if (!req || req.wait) continue;
      let c: string; try { c = aiChoose(req, (stream as any).battle, d); } catch { c = "default"; }
      players[side].write(c);
    }
  };
  const done = Promise.all([run("p1", D1), run("p2", D2)]);
  players.omniscient.write(`>start ${JSON.stringify({ formatid: "gen9randombattle" })}\n>player p1 ${JSON.stringify({ name: "A" })}\n>player p2 ${JSON.stringify({ name: "B" })}`);
  await Promise.race([done, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 30000))]);
  return { winner, errors };
}
(async () => {
  let w1 = 0, bad = 0, err = 0;
  for (let k = 0; k < N; k++) { try { const r = await one(); err += r.errors; if (r.winner === "A") w1++; if (!r.winner) bad++; } catch { bad++; } }
  console.log(`${D1} (p1) gana ${w1}/${N} contra ${D2}; fallos=${bad}, errores del motor=${err}`);
  process.exit(bad || err ? 1 : 0);
})();
