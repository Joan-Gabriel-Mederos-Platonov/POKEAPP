"use client";
import { useEffect, useRef, useState } from "react";
import { startBattle, type BattleSetup, type Difficulty, type Engine } from "@/lib/battle/engine";
import { activeMons, type BState, type Request } from "@/lib/battle/protocol";
import { useBattlePlayback } from "@/lib/battle/playback";
import { SCENES, type Fx } from "@/lib/battle/fx";
import type { FxRunner } from "@/lib/battle/playback";
import { moveSound, hitSound } from "@/lib/battle/sfx";
import { playCry, setSoundEnabled, sfx, soundEnabled, startMusic, stopMusic, unlockAudio } from "@/lib/battle/audio";
import { spriteUrl } from "@/lib/pokemon";
import $ from "jquery";
import BattleStage from "./BattleStage";
import DoublesPanel from "./DoublesPanel";
import { BattleLog, ExportTools, FieldPanel, GimmickPicker, MonInfo, MoveGrid, TeamStrip, gimmickSuffix, hpColor, ownPokes, type Gimmick } from "./battle-ui";
import { SD, dexIdFromSd, itemName, abilityName, toId } from "@/lib/teams";


/** Animaciones rápidas: las animaciones de los movimientos se saltan (queda solo el cambio de vida y el registro). */
function SpeedToggle() {
  const [fast, setFast] = useState(false);
  useEffect(() => { const v = localStorage.getItem("pk-fastfx") === "1"; setFast(v); $.fx.off = v; return () => { $.fx.off = false; }; }, []);
  return (
    <button type="button" className="b-sound" onClick={() => { const v = !fast; setFast(v); $.fx.off = v; localStorage.setItem("pk-fastfx", v ? "1" : "0"); }}
      title={fast ? "Animaciones rápidas (pulsa para volver a las normales)" : "Animaciones normales (pulsa para saltarlas)"} aria-label="Velocidad de animaciones">
      {fast ? "⏩" : "▶️"}
    </button>
  );
}

function SoundToggle() {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(soundEnabled()), []);
  return (
    <button type="button" className="b-sound" onClick={() => { const v = !on; setOn(v); setSoundEnabled(v); }} title={on ? "Quitar sonido" : "Poner sonido"} aria-label={on ? "Quitar sonido" : "Poner sonido"}>
      {on ? "🔊" : "🔇"}
    </button>
  );
}

/** Sonido de cada efecto. */
export function playFxSound(fx: Fx) {
  switch (fx.kind) {
    case "move": { const m = SD.moves[fx.move]; if (fx.miss) { sfx("down"); break; } moveSound(fx.move, m?.[2] ?? "normal", m?.[3] ?? "fisico"); break; }
    case "prepare": sfx("up"); break;
    case "cant": sfx("down"); break;
    case "hit": if (!fx.effect) hitSound(fx.pct); else sfx("hit"); break;
    case "shake": sfx("crit"); break;
    case "faint": if (!playCry(fx.dexId)) sfx("faint"); break;
    case "switch": if (!playCry(fx.dexId)) sfx("switch"); break;
    case "heal": sfx("heal"); break;
    case "boost": sfx(fx.up ? "up" : "down"); break;
    case "status": sfx("status"); break;
  }
}

/** Música durante el combate y fanfarria al final. */
export function useBattleMusic(seed: string, started: boolean, result: "win" | "lose" | "tie" | null) {
  const played = useRef(false);
  useEffect(() => {
    if (!started || result) return;
    played.current = true;
    startMusic(seed);
    return () => stopMusic();
  }, [seed, started, result]);
  // La fanfarria solo suena si has visto el combate en directo (no al abrir uno ya terminado)
  useEffect(() => { if (result && played.current) { stopMusic(true); sfx(result === "lose" ? "lose" : "win"); } }, [result]);
}

const WEATHER_CLASS: Record<string, string> = { sol: "sun", "sol intenso": "sun", lluvia: "rain", diluvio: "rain", "tormenta de arena": "sand", nieve: "snow", granizo: "snow" };

export function BattleBoard({ state, request, canAct, waitingText, onChoose, finished, footer, notice, fx = null, busy = false, scene = "pradera", runner, spectator, raw = "", onTimeout }: {
  state: BState; request: Request | null; canAct: boolean; waitingText: string; onChoose: (c: string) => void;
  finished?: React.ReactNode; footer?: React.ReactNode; notice?: React.ReactNode; fx?: Fx | null; busy?: boolean; scene?: string; runner?: FxRunner; spectator?: boolean; raw?: string; /** Si se da, aparece el temporizador opcional de turno (60 s) y esto se llama al agotarse. */ onTimeout?: () => void;
}) {
  const sceneInfo = SCENES.find((x) => x.id === scene) ?? SCENES[0];
  const [gimmick, setGimmick] = useState<Gimmick>("");
  const logRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLElement>(null);
  // Temblor del campo en golpes críticos y súper eficaces. Se reinicia la animación CSS sin volver a montar el campo
  // (antes se cambiaba la «key», lo que destruía los sprites y dejaba el campo vacío).
  useEffect(() => {
    const el = fieldRef.current;
    if (!el || fx?.kind !== "shake") return;
    el.classList.remove("fx-shake"); void el.offsetWidth; el.classList.add("fx-shake");
    const t = setTimeout(() => el.classList.remove("fx-shake"), 320);
    return () => clearTimeout(t);
  }, [fx]);
  const choose = (c: string) => { unlockAudio(); setGimmick(""); onChoose(c); };
  const req = request;
  const dbl = state.doubles;
  const mons1 = activeMons(state, "p1"), mons2 = activeMons(state, "p2");
  const own = ownPokes(req);
  const mySide = req?.side?.pokemon as { ident: string; details: string; condition: string; active: boolean; item: string; baseAbility: string; teraType: string; moves: string[] }[] | undefined;
  const activeReq = req?.active?.[0];
  const exactOf = (pos: number) => {
    const me = mySide?.[pos];
    if (!me?.active) return undefined;
    const [hp, max] = me.condition.split(" ")[0].split("/").map(Number);
    return max ? { hp, maxhp: max } : undefined;
  };
  const p2Fainted = Object.values(state.mons.p2).filter((m) => m.fainted).length;
  const p2Seen = Object.keys(state.mons.p2).length;
  const act = canAct && !busy && !!req && !req.wait;
  const [timerOn, setTimerOn] = useState(false);
  const [left, setLeft] = useState(60);
  const turnKey = `${req?.rqid ?? ""}:${state.turn}:${state.log.length}`;
  useEffect(() => {
    if (!timerOn || !act || !onTimeout) return;
    setLeft(60);
    const i = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerOn, act, turnKey]);
  const fired = useRef("");
  useEffect(() => {
    if (timerOn && act && left <= 0 && fired.current !== turnKey) { fired.current = turnKey; onTimeout?.(); }
  }, [left, timerOn, act, turnKey, onTimeout]);
  const forceSwitch = !!req?.forceSwitch?.[0];
  const preview = !!req?.teamPreview;
  const trapped = !!(activeReq?.trapped || activeReq?.maybeTrapped);
  const myPrefix = new RegExp(`^${req?.side?.id ?? "p1"}: `);

  return (
    <div className="battle">
      <section className="panel b-field" ref={fieldRef}>
        <BattleStage state={state} runner={runner} backdrop={sceneInfo.file} busy={busy}>
          {state.weather && WEATHER_CLASS[state.weather] && <div className={`b-weather ${WEATHER_CLASS[state.weather]}`} aria-hidden="true" />}
          <div className="b-overlay">
            <div className="b-top">
              <span className="small b-chip"><b>{state.names.p2 || "Rival"}</b> <span className="b-balls">{Array.from({ length: state.teamSize.p2 }, (_, i) => <i key={i} className={i < p2Fainted ? "fnt" : i < p2Seen ? "seen" : ""} />)}</span></span>
              <span className="b-top-right"><span className="small b-chip">{state.turn ? `Turno ${state.turn}` : sceneInfo.name}{state.weather ? ` · ${state.weather}` : ""}</span><SpeedToggle /><SoundToggle /></span>
            </div>
            <div className={`b-infos b-infos-p2 ${dbl ? "dbl" : ""}`}>{mons2.map((m, k) => <MonInfo key={k} m={m} side="p2" />)}</div>
            <div className={`b-infos b-infos-p1 ${dbl ? "dbl" : ""}`}>{mons1.map((m, k) => <MonInfo key={k} m={m} side="p1" own={m ? own.get(m.key) : undefined} exact={exactOf(k)} />)}</div>
          </div>
        </BattleStage>
        <FieldPanel state={state} spectator={spectator} />
        <div className="bt-teams">
          <TeamStrip state={state} side="p2" label={spectator ? state.names.p2 || "Jugador 2" : state.names.p2 || "Rival"} />
          <TeamStrip state={state} side="p1" own={spectator ? undefined : own} label={spectator ? state.names.p1 || "Jugador 1" : "Tu equipo"} />
        </div>
        {notice}
      </section>

      <section className="panel panel-pad b-controls">
        {finished ? <>{finished}<ExportTools state={state} raw={raw} /></> : (
          <>
            {state.error && <p className="small" style={{ color: "var(--danger)", marginTop: 0 }}>No se puede hacer eso: {state.error}</p>}
            {onTimeout && !finished && (
              <label className="small muted b-teracheck" style={{ marginTop: 0 }}>
                <input type="checkbox" checked={timerOn} onChange={(e) => setTimerOn(e.target.checked)} /> Temporizador de 60 s por turno{timerOn && act ? <b style={{ color: left <= 10 ? "var(--danger)" : "var(--text)" }}> · {Math.max(0, left)} s</b> : null}
              </label>
            )}
            {!act && <p className="small muted" style={{ marginTop: 0 }}>{busy && canAct ? "Turno en curso…" : waitingText}</p>}
            {preview && state.preview.length > 0 && (
              <>
                <div className="label" style={{ marginBottom: 8 }}>Equipo rival</div>
                <div className="pick-sprites" style={{ marginBottom: 6 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {state.preview.map((sp, i) => <img key={i} src={spriteUrl(dexIdFromSd(sp))} alt={sp} title={sp} width={56} height={56} />)}
                </div>
              </>
            )}
            {act && dbl && req && <DoublesPanel key={`${req.rqid ?? ""}:${state.turn}:${state.log.length}`} req={req} state={state} onChoose={choose} />}
            {act && !dbl && !forceSwitch && !preview && activeReq && (
              <>
                <div className="label" style={{ marginBottom: 8 }}>Ataques</div>
                <MoveGrid moves={activeReq.moves} mon={mons1[0]} own={mons1[0] ? own.get(mons1[0].key) : undefined} foe={mons2[0]} gimmick={gimmick} zMoves={activeReq.canZMove}
                  onPick={(i) => choose(`move ${i + 1}${gimmickSuffix(gimmick)}`)} />
                <GimmickPicker act={activeReq} gimmick={gimmick} setGimmick={setGimmick} />
              </>
            )}
            {act && !dbl && mySide && (
              <>
                <div className="label" style={{ margin: "14px 0 8px" }}>{preview ? "Elige quién sale primero" : forceSwitch ? "Elige quién sale" : trapped ? "No puedes cambiar" : "Cambiar"}</div>
                <div className="b-switch">
                  {mySide.map((p, i) => {
                    const fnt = p.condition.endsWith(" fnt");
                    const [hp, max] = p.condition.split(" ")[0].split("/").map(Number);
                    const name = p.ident.replace(myPrefix, "");
                    return (
                      <button key={i} type="button" className="b-sw" disabled={!preview && (p.active || fnt || (trapped && !forceSwitch))} onClick={() => choose(preview ? `team ${i + 1}` : `switch ${i + 1}`)}
                        title={`${name} · ${abilityName(toId(p.baseAbility))}${p.item ? ` · ${itemName(p.item)}` : ""}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={spriteUrl(dexIdFromSd(p.details.split(", ")[0]))} alt="" width={48} height={48} />
                        <span className="b-sw-name">{name}</span>
                        <span className="b-sw-hp"><i style={{ width: `${fnt ? 0 : Math.round((hp / max) * 100)}%`, background: hpColor((hp / max) * 100) }} /></span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {footer && <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap", marginTop: 14 }}>{footer}</div>}
          </>
        )}
      </section>

      <section className="panel panel-pad b-log-wrap">
        <BattleLog lines={state.log} logRef={logRef} />
      </section>
    </div>
  );
}

export default function BattleView({ setup, playerName, difficulty, sceneId, onFinish, onExit, onRematch }: {
  setup: BattleSetup; playerName: string; difficulty: Difficulty; sceneId?: string; onFinish?: (result: "win" | "lose" | "tie", turns: number) => void; onExit: () => void; onRematch: () => void;
}) {
  const [log, setLog] = useState("");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState(false);
  const [scene] = useState(() => (sceneId && SCENES.some((x) => x.id === sceneId) ? sceneId : SCENES[Math.floor(Math.random() * SCENES.length)].id));
  const [seed] = useState(() => String(Math.random()));
  const engine = useRef<Engine | null>(null);
  const runner: FxRunner = useRef(null);
  const { state, fx, busy } = useBattlePlayback(log, { onFx: playFxSound, runner });

  useEffect(() => {
    let alive = true;
    startBattle(setup, playerName, difficulty, (chunk) => {
      if (!alive) return;
      setLog((l) => (l ? `${l}\n${chunk}` : chunk));
      if (chunk.includes("|request|") || chunk.includes("|error|")) setSent(false);
    }).then((e) => { if (alive) { engine.current = e; setLoading(false); } else e.stop(); })
      .catch((e) => { console.error(e); if (alive) { setFailed(true); setLoading(false); } });
    return () => { alive = false; engine.current?.stop(); };
  }, [setup, playerName, difficulty]);

  const done = state.winner !== null && !busy;
  useBattleMusic(seed, !loading && !failed, done ? (state.winner === playerName ? "win" : state.winner === "" ? "tie" : "lose") : null);

  const reported = useRef(false);
  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    onFinish?.(state.winner === playerName ? "win" : state.winner === "" ? "tie" : "lose", state.turn);
  }, [done, state.winner, state.turn, playerName, onFinish]);

  if (failed) return <section className="panel panel-pad"><p>No se ha podido empezar el combate.</p><button type="button" className="btn" onClick={onExit}>Volver</button></section>;

  return (
    <BattleBoard
      state={state} raw={log} request={state.request} canAct={!sent && state.winner === null && !loading} fx={fx} busy={busy} scene={scene} runner={runner}
      waitingText={loading ? "Cargando el motor de combate…" : sent ? "Esperando a la IA…" : "Esperando…"}
      onChoose={(c) => { setSent(true); engine.current?.choose(c); }}
      onTimeout={() => { setSent(true); engine.current?.choose("default"); }}
      notice={loading ? <p className="muted small b-chip" style={{ textAlign: "center", position: "relative" }}>Cargando el motor de combate…</p> : null}
      finished={done ? (
        <div style={{ textAlign: "center" }}>
          <h2 style={{ margin: "4px 0 6px" }}>{state.winner === playerName ? "¡Has ganado!" : state.winner === "" ? "Empate" : "Ha ganado la IA"}</h2>
          <p className="small muted">Combate terminado en {state.turn} turnos.</p>
          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
            <button type="button" className="btn btn-gold" onClick={onRematch}>Revancha</button>
            <button type="button" className="btn" onClick={onExit}>Cambiar de equipo</button>
          </div>
        </div>
      ) : undefined}
      footer={<button type="button" className="btn btn-danger" onClick={onExit}>Rendirse</button>}
    />
  );
}
