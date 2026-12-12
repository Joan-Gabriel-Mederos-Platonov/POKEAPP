// Prueba del servidor PvP en dobles (server-sim.ts) y del registro público de espectadores.
// Uso: npx tsx scripts/sim-pvp-doubles.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Teams } from "@pkmn/sim";
import { TeamGenerators } from "@pkmn/randoms";
import { chooseSim, startSim, validateTeam, type SideId, type SimOut } from "../src/lib/battle/server-sim";
import { publicLog } from "../src/lib/battle/spectate";
import { validChoice } from "../src/lib/pvp";

Teams.setGeneratorFactory(TeamGenerators);
const txt = () => Teams.export(Teams.generate("gen9randomdoublesbattle"));

const fnt = (p: any) => p.condition.endsWith(" fnt");
/** Jugadas posibles para un pedido (objetivo a probar: 1, 2, -1, -2), de más a menos probable. */
function candidates(req: any): string[] {
  if (req.teamPreview) return [`team ${"123456".slice(0, req.maxChosenTeamSize || 6)}`];
  const side = req.side.pokemon;
  const n = req.active?.length ?? req.forceSwitch.length;
  const per: string[][] = [];
  const used: number[] = [];
  for (let i = 0; i < n; i++) {
    if (req.forceSwitch) {
      if (!req.forceSwitch[i]) { per.push(["pass"]); continue; }
      const k = side.findIndex((p: any, idx: number) => (side[i].reviving ? fnt(p) : !p.active && !fnt(p)) && !used.includes(idx));
      if (k < 0) per.push(["pass"]); else { used.push(k); per.push([`switch ${k + 1}`]); }
      continue;
    }
    if (fnt(side[i])) { per.push(["pass"]); continue; }
    const opts: string[] = [];
    req.active[i].moves.forEach((m: any, k: number) => {
      if (m.disabled || m.pp === 0) return;
      if (["normal", "any", "adjacentFoe"].includes(m.target)) for (const t of [1, 2]) opts.push(`move ${k + 1} ${t}`);
      else if (m.target === "adjacentAlly") opts.push(`move ${k + 1} ${-(2 - i)}`);
      else if (m.target === "adjacentAllyOrSelf") opts.push(`move ${k + 1} ${-(i + 1)}`);
      else opts.push(`move ${k + 1}`);
    });
    per.push(opts.slice(0, 6).length ? opts.slice(0, 6) : ["move 1"]);
  }
  let combos: string[][] = [[]];
  for (const o of per) combos = combos.flatMap((c) => o.map((x) => [...c, x]));
  return combos.slice(0, 40).map((c) => c.join(", "));
}

async function play(format: string, teams: [string, string]) {
  let out: SimOut = await startSim(format, { name: "Ana", team: teams[0] }, { name: "Beto", team: teams[1] });
  let log = out.log, steps = 0;
  while (!out.winner && steps++ < 400) {
    for (const side of ["p1", "p2"] as SideId[]) {
      const raw = out.request[side];
      if (!raw || out.winner) continue;
      const req = JSON.parse(raw);
      if (req.wait || out.pending.includes(side)) continue;
      let done = false, lastErr = "";
      for (const choice of candidates(req)) {
        if (!validChoice(choice, true)) throw new Error(`jugada con mala forma: ${choice}`);
        const next = await chooseSim(log, side, choice);
        if (next.error) { lastErr = `${choice}: ${next.error}`; continue; }
        out = next; log = next.log; done = true; break;
      }
      if (!done) { console.log(JSON.stringify(req.active?.map((a: any) => a.moves.map((m: any) => m.id + (m.disabled ? "!" : "")))), JSON.stringify(req.side.pokemon.map((p: any) => [p.ident, p.condition, p.active])), JSON.stringify(req.forceSwitch), out.pending, out.turn); throw new Error(`${side} sin jugada válida (${lastErr})`); }
    }
  }
  return { out, steps };
}

(async () => {
  // 1) Random Doubles: "default" para todo
  const a = await play("gen9randomdoublesbattle", ["", ""]);
  console.log("Random Doubles:", a.out.winner, "turnos", a.out.turn, "pasos", a.steps);
  if (!a.out.winner) throw new Error("no terminó");
  const pub = publicLog(a.out.view.p1.split("\n").filter((l) => !l.startsWith("|request|")).join("\n"));
  const exact = pub.split("\n").filter((l) => /^\|(switch|-damage|-heal)\|/.test(l)).filter((l) => { const c = l.split("|")[l.startsWith("|switch") ? 4 : 3] ?? ""; return /^\d+\/\d+/.test(c) && !c.startsWith("0") && !/\/100(\s|$)/.test(c); });
  console.log("líneas de vida que no son porcentaje en el registro público:", exact.length);
  if (exact.length) throw new Error("el registro público enseña vida exacta: " + exact[0]);
  if (pub.includes("#pending")) throw new Error("sale #pending");

  // 2) VGC: elegir 4 de 6 y jugar con "default"
  const t1 = txt(), t2 = txt();
  console.log("validateTeam VGC (equipo al azar, puede tener fallos de legalidad):", validateTeam("gen9vgc2025regi", t1).length, "problemas");
  const b = await play("gen9vgc2025regi", [t1, t2]);
  console.log("VGC:", b.out.winner, "turnos", b.out.turn);
  if (!b.out.winner) throw new Error("VGC no terminó");

  // 3) Elecciones pendientes: cuando solo ha elegido uno, el espectador no ve nada nuevo
  let o = await startSim("gen9randomdoublesbattle", { name: "Ana", team: "" }, { name: "Beto", team: "" });
  const before = publicLog(o.view.p1);
  o = await chooseSim(o.log, "p1", candidates(JSON.parse(o.request.p1!))[0]);
  if (!o.pending.includes("p1") || publicLog(o.view.p1) !== before) throw new Error("la elección pendiente se filtra al registro público");
  console.log("pendientes: OK");
  console.log("OK");
  process.exit(0);
})().catch((e) => { console.error("FALLO:", e.message); process.exit(1); });
