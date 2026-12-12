// Prueba del protocolo: combates IA contra IA y comprueba que cada mensaje del motor se traduce sin errores.
// Uso: npx tsx scripts/test-protocol.ts [n] [formato]
/* eslint-disable @typescript-eslint/no-explicit-any */
import { BattleStreams, Teams } from "@pkmn/sim";
import { TeamGenerators } from "@pkmn/randoms";
import { aiChooseDoubles, type Difficulty } from "../src/lib/battle/engine";
import { initialState, reduce } from "../src/lib/battle/protocol";

Teams.setGeneratorFactory(TeamGenerators);
const N = Number(process.argv[2] || 30);
const FORMAT = process.argv[3] || "gen9randombattle";
const SILENT_OK = new Set(["", "request", "player", "poke", "teamsize", "gametype", "gen", "tier", "rule", "clearpoke", "start", "upkeep", "t:", "teampreview", "turn", "switch", "drag", "-anim", "-hint", "-waiting", "-combine", "-formechange", "detailschange", "-heal", "-damage", "-boost", "-unboost", "-weather", "-sethp", "-start", "-end", "-status", "-curestatus", "-ability", "-item", "-enditem", "-sideend", "faint", "swap", "-singleturn", "-singlemove", "-mustrecharge", "-terastallize", "-fieldend", "-fieldstart", "-sidestart", "-transform", "-copyboost", "-swapboost", "-setboost", "-invertboost", "-clearboost", "-clearallboost", "-cureteam", "-clearpositiveboost", "-clearnegativeboost", "-swapsideconditions", "-endability", "replace", "error"]);

async function one(k: number) {
  const stream = new BattleStreams.BattleStream();
  const players = BattleStreams.getPlayerStreams(stream);
  const lines: string[] = [];
  const run = async (side: "p1" | "p2") => {
    for await (const chunk of players[side]) {
      for (const line of chunk.split("\n")) {
        if (side === "p1") lines.push(line);
        if (line.startsWith("|error|")) { players[side].write("default"); continue; }
        if (!line.startsWith("|request|")) continue;
        const req = JSON.parse(line.slice(9) || "null");
        if (!req || req.wait) continue;
        players[side].write(aiChooseDoubles(req, (stream as any).battle, (["easy", "normal", "hard"] as Difficulty[])[k % 3]));
      }
    }
  };
  const done = Promise.all([run("p1"), run("p2")]);
  players.omniscient.write(`>start ${JSON.stringify({ formatid: FORMAT })}\n>player p1 ${JSON.stringify({ name: "A" })}\n>player p2 ${JSON.stringify({ name: "B" })}`);
  await Promise.race([done, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 30000))]);
  return lines;
}

(async () => {
  const seen = new Map<string, number>(); const silent = new Map<string, string>(); const bad: string[] = []; let total = 0;
  for (let k = 0; k < N; k++) {
    const lines = await one(k);
    let st = initialState(); if (FORMAT.includes("doubles")) st = reduce(st, "|gametype|doubles");
    for (const line of lines) {
      if (!line.startsWith("|")) continue;
      const before = st.log.length;
      try { st = reduce(st, line); } catch (e) { bad.push(`CRASH ${line}: ${(e as Error).message}`); continue; }
      total++;
      const cmd = line.split("|")[1];
      for (const l of st.log.slice(before)) { const key = `${cmd}: ${l.text.replace(/[A-ZÁÉÍÓÚa-záéíóúñ]+( rival)?/, "·").slice(0, 60)}`; seen.set(key, (seen.get(key) ?? 0) + 1); }
      for (const l of st.log.slice(before)) if (/undefined|NaN|\[object|\{n\}|\{de\}|\{m\}/.test(l.text)) bad.push(`TEXTO ${line} → ${l.text}`);
      if (st.log.length === before && !SILENT_OK.has(cmd) && !silent.has(cmd)) silent.set(cmd, line);
    }
  }
  console.log(`${N} combates, ${total} líneas`);
  console.log("Mensajes sin texto:", silent.size ? [...silent].map(([c, l]) => `${c} (${l})`).join("\n  ") : "ninguno");
  if (process.env.SHOW) for (const [k, n] of [...seen].sort()) console.log(`${n}\t${k}`);
  console.log(bad.length ? `PROBLEMAS:\n${[...new Set(bad)].slice(0, 30).join("\n")}` : "OK sin errores de texto");
  process.exit(bad.length ? 1 : 0);
})();
