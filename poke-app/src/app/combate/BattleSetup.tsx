"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { teamsApi } from "@/lib/client-api";
import { importTeam, type SavedTeam } from "@/lib/teams";
import { SCENES } from "@/lib/battle/fx";
import { addHistory, clearHistory, readHistory, type AiRecord } from "@/lib/ai-history";
import type { BattleSetup as Setup, Difficulty } from "@/lib/battle/engine";
import GenPicker from "@/components/GenPicker";
import { genLabel } from "@/lib/gens";
import TeamCards, { problemsOf } from "@/components/TeamCards";
import BattleView from "./BattleView";

const DIFFS: { id: Difficulty; name: string; text: string }[] = [
  { id: "easy", name: "Fácil", text: "Elige sus movimientos al azar. Ideal para probar un equipo." },
  { id: "normal", name: "Normal", text: "Calcula tipos, ventajas y cambia de Pokémon cuando le conviene." },
  { id: "hard", name: "Difícil", text: "Estima el daño, remata cuando puede y huye de los golpes fuertes." },
];
const SIZES = [0, 1, 3, 6];
const LEVELS = [0, 50, 100];
const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? "ahora" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
};

export default function BattleSetup({ playerName, initialTeam }: { playerName: string; initialTeam: string }) {
  const [teams, setTeams] = useState<SavedTeam[] | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"random" | "team">(initialTeam ? "team" : "random");
  const [pick, setPick] = useState<string>(initialTeam);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [size, setSize] = useState(0);
  const [level, setLevel] = useState(0);
  const [gen, setGen] = useState(0);
  const [kind, setKind] = useState<"singles" | "doubles" | "vgc">("singles");
  const [scene, setScene] = useState("");
  const [battle, setBattle] = useState<{ setup: Setup; key: number; team: string } | null>(null);
  const [history, setHistory] = useState<AiRecord[]>([]);

  useEffect(() => {
    setHistory(readHistory());
    teamsApi<{ teams: SavedTeam[] }>("list").then((r) => {
      if (r.ok) setTeams((r.teams ?? []).filter((t) => importTeam(t.data).sets.length > 0));
      else { setTeams([]); setError(r.error ?? ""); }
    });
  }, []);

  const chosen = teams?.find((x) => x.id === pick && !problemsOf(x, gen).length);
  const ready = mode === "random" || !!chosen;
  const mineCount = chosen ? importTeam(chosen.data).sets.length : 6;
  const doubles = kind !== "singles";
  const vgc = kind === "vgc" && mode === "team";
  const rivalCount = Math.max(doubles ? 2 : 1, size || (mode === "team" ? mineCount : 6));

  const start = () => {
    const opts = { size: size || undefined, level: level || undefined, gen: gen || undefined, doubles: doubles || undefined, vgc: vgc || undefined };
    if (mode === "random") return setBattle({ setup: { mode: "random", ...opts }, key: Date.now(), team: "Equipo aleatorio" });
    if (chosen) setBattle({ setup: { mode: "team", team: chosen.data, ...opts }, key: Date.now(), team: chosen.name });
  };
  const finish = useCallback((result: "win" | "lose" | "tie", turns: number) => {
    if (!battle) return;
    addHistory({ at: Date.now(), result, turns, format: `${battle.setup.mode === "random" ? "Random Battle" : "Mi equipo"}${battle.setup.vgc ? " · VGC" : battle.setup.doubles ? " · dobles" : ""}`, difficulty, team: battle.team, size: battle.setup.size ?? 0 });
    setHistory(readHistory());
  }, [battle, difficulty]);

  const wins = history.filter((h) => h.result === "win").length;
  const rate = useMemo(() => (history.length ? Math.round((wins / history.length) * 100) : 0), [history, wins]);

  if (battle) return <BattleView key={battle.key} setup={battle.setup} playerName={playerName} difficulty={difficulty} sceneId={scene || undefined} onFinish={finish} onExit={() => setBattle(null)} onRematch={() => setBattle({ ...battle, key: Date.now() })} />;

  return (
    <div className="setup">
      <div className="cards cards-2">
        <section className="panel panel-pad">
          <h2 className="section-title">1 · Formato</h2>
          <div className="opt-grid">
            <button type="button" className={`card opt ${mode === "random" ? "on" : ""}`} onClick={() => { setMode("random"); if (kind === "vgc") setKind("doubles"); }}><b>Random Battle</b>
              <span className="small muted">Tú y la IA recibís un equipo al azar con sets ya preparados. Sin preparación.</span>
            </button>
            <button type="button" className={`card opt ${mode === "team" ? "on" : ""}`} onClick={() => setMode("team")}><b>Con mi equipo</b>
              <span className="small muted">Usas uno de tus equipos del teambuilder contra un rival al azar.</span>
            </button>
          </div>
          <div className="label" style={{ margin: "12px 0 6px" }}>Tipo de combate</div>
          <div className="chips">
            <button type="button" className={`chip ${kind === "singles" ? "active" : ""}`} onClick={() => setKind("singles")}>Individual (1 contra 1)</button>
            <button type="button" className={`chip ${kind === "doubles" ? "active" : ""}`} onClick={() => { setKind("doubles"); if (size === 1) setSize(0); }}>Dobles (2 contra 2)</button>
            <button type="button" className={`chip ${kind === "vgc" ? "active" : ""}`} onClick={() => { setKind("vgc"); setMode("team"); if (size === 1) setSize(0); }}>Dobles VGC (llevas 4 de 6, nivel 50)</button>
          </div>
          <p className="small muted" style={{ margin: "10px 0 0" }}>{gen ? `Solo Pokémon de la ${genLabel(gen)}, también en el equipo rival. ` : ""}{doubles ? (vgc ? "Formato de torneo: eliges 4 de tus 6 Pokémon y todos combaten a nivel 50. " : "Dos Pokémon por bando, con objetivos, ataques que golpean a varios y cambios por Pokémon. ") : "Combate individual (1 contra 1). "}Reglas reales de Showdown, con Teracristalización.</p>
        </section>

        <section className="panel panel-pad">
          <h2 className="section-title">2 · Rival</h2>
          <div className="rival-card">
            <div className="rival-sprites" aria-hidden>{Array.from({ length: rivalCount }, (_, i) => <span key={i}>?</span>)}</div>
            <div><b>Equipo al azar</b><div className="small muted">Se genera al empezar el combate. No podrás verlo hasta que salga cada Pokémon.</div></div>
          </div>
          <div className="label" style={{ margin: "12px 0 6px" }}>Pokémon del rival</div>
          <div className="chips">
            {SIZES.filter((n) => !(doubles && n === 1)).map((n) => <button key={n} type="button" className={`chip ${size === n ? "active" : ""}`} onClick={() => setSize(n)}>{n === 0 ? (mode === "team" ? "Como el mío" : "6") : n === 1 ? "1 (duelo)" : n}</button>)}
          </div>
          <div className="label" style={{ margin: "12px 0 6px" }}>Generación de los Pokémon</div>
          <GenPicker value={gen} onChange={setGen} />
          <div className="label" style={{ margin: "12px 0 6px" }}>Nivel</div>
          <div className="chips">
            {LEVELS.map((n) => <button key={n} type="button" className={`chip ${level === n ? "active" : ""}`} onClick={() => setLevel(n)}>{n === 0 ? "Automático" : `Nv. ${n}`}</button>)}
          </div>
        </section>
      </div>

      {mode === "team" && (
        <section className="panel panel-pad" style={{ marginTop: 14 }}>
          <h2 className="section-title">Tu equipo</h2>
          <TeamCards teams={teams} value={pick} onChange={setPick} gen={gen} />
          {error && <p className="small" style={{ color: "var(--danger)" }}>{error}</p>}
          <p className="small muted" style={{ marginBottom: 0 }}>¿Quieres cambiar algo? Ve a la pestaña «Mis equipos» o al <Link href="/equipos" className="move-link">teambuilder</Link>.</p>
        </section>
      )}

      <section className="panel panel-pad" style={{ marginTop: 14 }}>
        <h2 className="section-title">3 · Dificultad de la IA</h2>
        <div className="opt-grid opt-3">
          {DIFFS.map((d) => (
            <button key={d.id} type="button" className={`card opt ${difficulty === d.id ? "on" : ""}`} onClick={() => setDifficulty(d.id)}><b>{d.name}</b><span className="small muted">{d.text}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel panel-pad" style={{ marginTop: 14 }}>
        <h2 className="section-title">4 · Escenario</h2>
        <div className="scene-grid">
          <button type="button" className={`scene-card ${scene === "" ? "on" : ""}`} onClick={() => setScene("")}><b>Aleatorio</b></button>
          {SCENES.map((s) => (
            <button key={s.id} type="button" className={`scene-card ${scene === s.id ? "on" : ""}`} onClick={() => setScene(s.id)} style={{ backgroundImage: `linear-gradient(transparent 40%, rgba(0,0,0,.75)), url(/fx/${s.file})` }}>
              <b>{s.name}</b>
            </button>
          ))}
        </div>
      </section>

      <section className="panel panel-pad setup-go" style={{ marginTop: 14 }}>
        <div>
          <b>{mode === "random" ? "Random Battle" : chosen ? chosen.name : "Elige un equipo"}</b>
          <div className="small muted">
            {vgc ? "4 de 6" : `${rivalCount} Pokémon`} por bando · {doubles ? "dobles" : "individual"} · {gen ? `${gen}ª gen` : "todas las gens"} · {level ? `Nv. ${level}` : "nivel automático"} · IA {DIFFS.find((d) => d.id === difficulty)?.name.toLowerCase()} · {scene ? SCENES.find((s) => s.id === scene)?.name : "escenario aleatorio"}
          </div>
        </div>
        <button type="button" className="btn btn-gold btn-big" onClick={start} disabled={!ready}>¡A combatir!</button>
      </section>

      <section className="panel panel-pad" style={{ marginTop: 14 }}>
        <h2 className="section-title">Tu historial contra la IA</h2>
        {history.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Todavía no has terminado ningún combate. Se guarda en este navegador.</p> : (
          <>
            <p className="small muted" style={{ marginTop: 0 }}>{history.length} combates · {wins} victorias ({rate} %)</p>
            <div className="pvp-list">
              {history.slice(0, 8).map((h, i) => (
                <div key={i} className="card pvp-row">
                  <span><b>{h.team}</b> <span className="small muted">· {h.format}</span></span>
                  <span className="small muted">IA {h.difficulty === "easy" ? "fácil" : h.difficulty === "hard" ? "difícil" : "normal"} · {h.turns} turnos · {ago(h.at)}</span>
                  <span className={`pill ${h.result === "win" ? "teal" : h.result === "lose" ? "bad" : ""}`}>{h.result === "win" ? "Victoria" : h.result === "lose" ? "Derrota" : "Empate"}</span>
                </div>
              ))}
            </div>
            <button type="button" className="btn" style={{ marginTop: 10 }} onClick={() => { clearHistory(); setHistory([]); }}>Borrar historial</button>
          </>
        )}
      </section>
    </div>
  );
}
