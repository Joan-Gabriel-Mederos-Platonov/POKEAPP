"use client";
// Poke KBT · reproduce un combate guardado (el protocolo de Showdown) como espectador.
import { useRef, useState } from "react";
import { useBattlePlayback, type FxRunner } from "@/lib/battle/playback";
import { SCENES } from "@/lib/battle/fx";
import { BattleBoard, playFxSound } from "../BattleView";

export default function ReplayViewer() {
  const [log, setLog] = useState("");
  const [text, setText] = useState("");
  const [run, setRun] = useState(0);
  const runner: FxRunner = useRef(null);
  const [scene, setScene] = useState(SCENES[0].id);
  const load = (raw: string) => {
    const clean = raw.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("|") && !l.startsWith("|request|")).join("\n");
    if (!clean.includes("|player|")) { alert("Ese texto no parece una repetición de Poke KBT."); return; }
    setLog(""); setRun((n) => n + 1);
    setTimeout(() => setLog(clean), 50);
  };
  return (
    <>
      <section className="panel panel-pad" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <input type="file" accept=".log,.txt,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; if (f) load(await f.text()); }} />
          <label className="small muted">Escenario <select className="input" value={scene} onChange={(e) => setScene(e.target.value)}>{SCENES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          {log && <button type="button" className="btn" onClick={() => load(log)}>Ver otra vez</button>}
        </div>
        <details style={{ marginTop: 10 }}><summary className="small muted" style={{ cursor: "pointer" }}>O pegar el texto de la repetición</summary>
          <textarea className="input" rows={4} style={{ width: "100%", marginTop: 8 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="|player|p1|…" />
          <button type="button" className="btn btn-gold" style={{ marginTop: 8 }} disabled={!text.trim()} onClick={() => load(text)}>Reproducir</button>
        </details>
      </section>
      {log ? <Player key={run} log={log} scene={scene} runner={runner} /> : <p className="muted small">Elige un archivo de repetición para empezar.</p>}
    </>
  );
}

function Player({ log, scene, runner }: { log: string; scene: string; runner: FxRunner }) {
  const { state, fx, busy } = useBattlePlayback(log, { onFx: playFxSound, runner, spectator: true });
  const over = state.winner !== null && !busy;
  return (
    <BattleBoard state={state} raw={log} request={null} canAct={false} onChoose={() => {}} fx={fx} busy={busy} scene={scene} runner={runner} spectator
      waitingText={over ? "Repetición terminada." : "Reproduciendo…"}
      finished={over ? <div style={{ textAlign: "center" }}><h2 style={{ margin: "4px 0 6px" }}>{state.winner ? `Ganó ${state.winner}` : "Empate"}</h2><p className="small muted">{state.turn} turnos.</p></div> : undefined} />
  );
}
