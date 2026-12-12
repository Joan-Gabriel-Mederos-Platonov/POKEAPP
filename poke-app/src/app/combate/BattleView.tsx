"use client";
import { useEffect, useRef, useState } from "react";
import { startBattle, type BattleSetup, type Difficulty, type Engine } from "@/lib/battle/engine";
import { STATUS_SHORT, type BMon, type BState, type Request, type Side } from "@/lib/battle/protocol";
import { useBattlePlayback } from "@/lib/battle/playback";
import { SCENES, type Fx } from "@/lib/battle/fx";
import type { FxRunner } from "@/lib/battle/playback";
import { moveSound, hitSound } from "@/lib/battle/sfx";
import { getVolumes, playCry, setSoundEnabled, setVolumes, sfx, soundEnabled, startMusic, stopMusic, unlockAudio } from "@/lib/battle/audio";
import { TYPE_COLOR, TYPE_NAME, spriteUrl, type TypeId } from "@/lib/pokemon";
import BattleStage from "./BattleStage";
import { SD, dexIdFromSd, itemName, moveName, moveType, abilityName, toId } from "@/lib/teams";

const hpColor = (p: number) => (p > 50 ? "var(--ok)" : p > 20 ? "#e9b100" : "var(--danger)");
const typeName = (t: string) => (t === "stellar" ? "Astral" : TYPE_NAME[t as TypeId] ?? t);
const typeColor = (t: string) => (t === "stellar" ? "#5b8bd6" : TYPE_COLOR[t as TypeId] ?? "#888");
const BOOST_SHORT: Record<string, string> = { atk: "Atq", def: "Def", spa: "AtE", spd: "DfE", spe: "Vel", accuracy: "Pre", evasion: "Eva" };

/** Nombre, vida, estado y cambios de estadísticas de un Pokémon (encima del campo). */
function MonInfo({ m, side, exact }: { m: BMon | null; side: Side; exact?: { hp: number; maxhp: number } }) {
  if (!m) return null;
  const pct = Math.max(0, Math.round((m.hp / m.maxhp) * 100));
  return (
    <div className={`b-info b-info-${side} ${m.fainted ? "fnt" : ""}`}>
      <div className="b-name"><b>{m.name}</b> <span className="muted small">Nv. {m.level}</span></div>
      <div className="b-hp"><div style={{ width: `${pct}%`, background: hpColor(pct) }} /></div>
      <div className="small" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <span className="mono">{exact ? `${exact.hp}/${exact.maxhp}` : `${pct} %`}</span>
        {m.status && <span className={`b-status ${m.status}`}>{STATUS_SHORT[m.status] ?? m.status}</span>}
        {m.tera && <span className="b-tera" style={{ background: typeColor(m.tera) }}>Tera {typeName(m.tera)}</span>}
        {Object.entries(m.boosts).filter(([, v]) => v).map(([k, v]) => <span key={k} className={`b-boost ${v > 0 ? "up" : "down"}`}>{BOOST_SHORT[k] ?? k} {v > 0 ? "+" : ""}{v}</span>)}
      </div>
    </div>
  );
}

function SoundToggle() {
  const [on, setOn] = useState(true);
  const [open, setOpen] = useState(false);
  const [vol, setVol] = useState({ music: 0.7, effects: 0.8 });
  useEffect(() => { setOn(soundEnabled()); setVol(getVolumes()); }, []);
  const change = (k: "music" | "effects", n: number) => { const v = { ...vol, [k]: n }; setVol(v); setVolumes(v); };
  return (
    <span className="b-sound-wrap">
      <button type="button" className="b-sound" onClick={() => { const v = !on; setOn(v); setSoundEnabled(v); }} title={on ? "Quitar sonido" : "Poner sonido"} aria-label={on ? "Quitar sonido" : "Poner sonido"}>
        {on ? "🔊" : "🔇"}
      </button>
      <button type="button" className="b-sound" onClick={() => setOpen(!open)} title="Volumen" aria-label="Ajustar el volumen" aria-expanded={open}>⚙</button>
      {open && (
        <span className="b-vol">
          <label>Música<input type="range" min={0} max={1} step={0.05} value={vol.music} onChange={(e) => change("music", Number(e.target.value))} /></label>
          <label>Efectos<input type="range" min={0} max={1} step={0.05} value={vol.effects} onChange={(e) => change("effects", Number(e.target.value))} /></label>
        </span>
      )}
    </span>
  );
}

/** Sonido de cada efecto. */
export function playFxSound(fx: Fx) {
  switch (fx.kind) {
    case "move": { const m = SD.moves[fx.move]; if (fx.miss) { sfx("down"); break; } moveSound(fx.move, m?.[2] ?? "normal", m?.[3] ?? "fisico"); break; }
    case "prepare": sfx("up"); break;
    case "cant": sfx("down"); break;
    case "hit": if (!fx.effect) hitSound(fx.pct); else sfx("hit"); break;
    case "shake": sfx(fx.eff === "super" ? "super" : "crit"); break;
    case "eff": sfx(fx.eff); break;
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

export function BattleBoard({ state, request, canAct, waitingText, onChoose, finished, footer, notice, fx = null, busy = false, scene = "pradera", runner }: {
  state: BState; request: Request | null; canAct: boolean; waitingText: string; onChoose: (c: string) => void;
  finished?: React.ReactNode; footer?: React.ReactNode; notice?: React.ReactNode; fx?: Fx | null; busy?: boolean; scene?: string; runner?: FxRunner;
}) {
  const sceneInfo = SCENES.find((x) => x.id === scene) ?? SCENES[0];
  const [tera, setTera] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [state.log.length]);
  const choose = (c: string) => { unlockAudio(); setTera(false); onChoose(c); };
  const req = request;
  const p1 = state.active.p1 ? state.mons.p1[state.active.p1] : null;
  const p2 = state.active.p2 ? state.mons.p2[state.active.p2] : null;
  const mySide = req?.side?.pokemon as { ident: string; details: string; condition: string; active: boolean; item: string; baseAbility: string; teraType: string; moves: string[] }[] | undefined;
  const activeReq = req?.active?.[0];
  const exact = (() => {
    const me = mySide?.find((p) => p.active);
    if (!me) return undefined;
    const [hp, max] = me.condition.split(" ")[0].split("/").map(Number);
    return max ? { hp, maxhp: max } : undefined;
  })();
  const p2Fainted = Object.values(state.mons.p2).filter((m) => m.fainted).length;
  const p2Seen = Object.keys(state.mons.p2).length;
  const act = canAct && !busy && !!req && !req.wait;
  const forceSwitch = !!req?.forceSwitch?.[0];
  const preview = !!req?.teamPreview;
  const trapped = !!(activeReq?.trapped || activeReq?.maybeTrapped);
  const myPrefix = new RegExp(`^${req?.side?.id ?? "p1"}: `);

  return (
    <div className="battle">
      <section className={`panel b-field ${fx?.kind === "shake" ? "fx-shake" : ""}`} key={fx?.kind === "shake" ? fx.id : "field"}>
        <BattleStage state={state} runner={runner} backdrop={sceneInfo.file} busy={busy}>
          {state.weather && WEATHER_CLASS[state.weather] && <div className={`b-weather ${WEATHER_CLASS[state.weather]}`} aria-hidden="true" />}
          <div className="b-overlay">
            <div className="b-top">
              <span className="small b-chip"><b>{state.names.p2 || "Rival"}</b> <span className="b-balls">{Array.from({ length: state.teamSize.p2 }, (_, i) => <i key={i} className={i < p2Fainted ? "fnt" : i < p2Seen ? "seen" : ""} />)}</span></span>
              <span className="b-top-right"><span className="small b-chip">{state.turn ? `Turno ${state.turn}` : sceneInfo.name}{state.weather ? ` · ${state.weather}` : ""}</span><SoundToggle /></span>
            </div>
            <MonInfo m={p2} side="p2" />
            <MonInfo m={p1} side="p1" exact={exact} />
          </div>
        </BattleStage>
        {(state.hazards.p1.length > 0 || state.hazards.p2.length > 0) && (
          <div className="small b-hazards">
            {state.hazards.p2.length > 0 && <span className="b-chip">Lado rival: {state.hazards.p2.map((h) => moveName(h)).join(", ")}</span>}
            {state.hazards.p1.length > 0 && <span className="b-chip">Tu lado: {state.hazards.p1.map((h) => moveName(h)).join(", ")}</span>}
          </div>
        )}
        {notice}
      </section>

      <section className="panel panel-pad b-controls">
        {finished ?? (
          <>
            {state.error && <p className="small" style={{ color: "var(--danger)", marginTop: 0 }}>No se puede hacer eso: {state.error}</p>}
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
            {act && !forceSwitch && !preview && activeReq && (
              <>
                <div className="label" style={{ marginBottom: 8 }}>Ataques</div>
                <div className="b-moves">
                  {activeReq.moves.map((m: { id: string; move: string; pp: number; maxpp: number; disabled?: boolean }, i: number) => {
                    const t = moveType(toId(m.id));
                    return (
                      <button key={i} type="button" className="b-move" style={{ "--mt": typeColor(t) } as React.CSSProperties} disabled={!!m.disabled || m.pp === 0} onClick={() => choose(`move ${i + 1}${tera ? " terastallize" : ""}`)}>
                        <b>{moveName(toId(m.id))}</b>
                        <span>{typeName(t)}{m.maxpp ? ` · PP ${m.pp}/${m.maxpp}` : ""}</span>
                      </button>
                    );
                  })}
                </div>
                {activeReq.canTerastallize && (
                  <label className="b-teracheck small">
                    <input type="checkbox" checked={tera} onChange={(e) => setTera(e.target.checked)} /> Teracristalizar al tipo <b style={{ color: typeColor(toId(activeReq.canTerastallize)) }}>{typeName(toId(activeReq.canTerastallize))}</b>
                  </label>
                )}
              </>
            )}
            {act && mySide && (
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
        <h2 className="section-title">Registro</h2>
        <div className="b-log" ref={logRef}>
          {state.log.map((l, i) => <div key={i} className={`b-line ${l.kind ?? ""}`}>{l.text}</div>)}
        </div>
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
      state={state} request={state.request} canAct={!sent && state.winner === null && !loading} fx={fx} busy={busy} scene={scene} runner={runner}
      waitingText={loading ? "Cargando el motor de combate…" : sent ? "Esperando a la IA…" : "Esperando…"}
      onChoose={(c) => { setSent(true); engine.current?.choose(c); }}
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
