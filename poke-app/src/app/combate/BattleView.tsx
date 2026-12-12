"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { startBattle, type BattleSetup, type Difficulty, type Engine } from "@/lib/battle/engine";
import { STATUS_SHORT, type BMon, type BState, type Request, type Side } from "@/lib/battle/protocol";
import { useBattlePlayback } from "@/lib/battle/playback";
import { SCENES, STATUS_PARTICLE, TYPE_PARTICLE, type Fx } from "@/lib/battle/fx";
import { setSoundEnabled, sfx, soundEnabled, startMusic, stopMusic, unlockAudio } from "@/lib/battle/audio";
import { TYPE_COLOR, TYPE_NAME, backSpriteUrl, battleSpriteUrl, spriteUrl, type TypeId } from "@/lib/pokemon";
import BattleBackground from "./BattleBackground";
import { dexIdFromSd, itemName, moveName, moveType, abilityName, toId } from "@/lib/teams";

const hpColor = (p: number) => (p > 50 ? "var(--ok)" : p > 20 ? "#e9b100" : "var(--danger)");
const typeName = (t: string) => (t === "stellar" ? "Astral" : TYPE_NAME[t as TypeId] ?? t);
const typeColor = (t: string) => (t === "stellar" ? "#5b8bd6" : TYPE_COLOR[t as TypeId] ?? "#888");
const BOOST_SHORT: Record<string, string> = { atk: "Atq", def: "Def", spa: "AtE", spd: "DfE", spe: "Vel", accuracy: "Pre", evasion: "Eva" };

/** Clases de animación del sprite según el efecto en curso. */
function spriteFx(fx: Fx | null, side: Side) {
  if (!fx) return "";
  if (fx.kind === "move" && fx.from === side) return fx.cat === "fisico" ? "fx-lunge" : fx.cat === "especial" ? "fx-cast" : "fx-cast";
  if ((fx.kind === "hit") && fx.side === side) return fx.indirect ? "fx-hurt" : "fx-hit";
  if (fx.kind === "faint" && fx.side === side) return "fx-faint";
  if (fx.kind === "switch" && fx.side === side) return "fx-enter";
  return "";
}

function Sprite({ id, back }: { id: number; back: boolean }) {
  // Primero el animado; si no existe, el normal (de espaldas para tu Pokémon)
  const [stage, setStage] = useState(0);
  useEffect(() => setStage(0), [id]);
  const src = stage === 0 ? battleSpriteUrl(id, back) : stage === 1 && back ? backSpriteUrl(id) : spriteUrl(id);
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`b-sprite ${stage === 0 ? "anim" : ""} ${back && stage === 2 ? "flip" : ""}`} src={src} alt="" onError={() => setStage((s) => (s === 0 ? (back ? 1 : 2) : 2))} draggable={false} />;
}

function MonCard({ m, side, exact, fx, sprRef }: { m: BMon | null; side: Side; exact?: { hp: number; maxhp: number }; fx: Fx | null; sprRef: React.RefObject<HTMLDivElement | null> }) {
  if (!m) return <div className={`b-mon ${side}`}><div className="b-spr" ref={sprRef}><span className="b-plat" /></div></div>;
  const pct = Math.max(0, Math.round((m.hp / m.maxhp) * 100));
  return (
    <div className={`b-mon ${side} ${m.fainted ? "fnt" : ""}`}>
      <div className="b-info">
        <div className="b-name"><b>{m.name}</b> <span className="muted small">Nv. {m.level}</span></div>
        <div className="b-hp"><div style={{ width: `${pct}%`, background: hpColor(pct) }} /></div>
        <div className="small" style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <span className="mono">{exact ? `${exact.hp}/${exact.maxhp}` : `${pct} %`}</span>
          {m.status && <span className={`b-status ${m.status}`}>{STATUS_SHORT[m.status] ?? m.status}</span>}
          {m.tera && <span className="b-tera" style={{ background: typeColor(m.tera) }}>Tera {typeName(m.tera)}</span>}
          {Object.entries(m.boosts).filter(([, v]) => v).map(([k, v]) => <span key={k} className={`b-boost ${v > 0 ? "up" : "down"}`}>{BOOST_SHORT[k] ?? k} {v > 0 ? "+" : ""}{v}</span>)}
        </div>
      </div>
      <div className={`b-spr ${spriteFx(fx, side)}`} ref={sprRef} key={`${m.key}-${fx && "side" in fx && fx.side === side && fx.kind === "switch" ? fx.id : ""}`}>
        <span className="b-plat" />
        <Sprite id={m.dexId || 0} back={side === "p1"} />
      </div>
    </div>
  );
}

/** Capa de efectos: proyectiles, explosiones de partículas del tipo del ataque, anillos de estado… */
function FxLayer({ fx, field, spr }: { fx: Fx | null; field: React.RefObject<HTMLElement | null>; spr: Record<Side, React.RefObject<HTMLDivElement | null>> }) {
  const [pos, setPos] = useState<{ fx: Fx; a: { x: number; y: number }; b: { x: number; y: number } } | null>(null);
  useLayoutEffect(() => {
    if (!fx || !field.current) { setPos(null); return; }
    const f = field.current.getBoundingClientRect();
    const center = (side: Side) => {
      const r = spr[side].current?.getBoundingClientRect();
      return r ? { x: r.left - f.left + r.width / 2, y: r.top - f.top + r.height * 0.55 } : { x: side === "p1" ? f.width * 0.25 : f.width * 0.75, y: side === "p1" ? f.height * 0.7 : f.height * 0.35 };
    };
    if (fx.kind === "move") setPos({ fx, a: center(fx.from), b: center(fx.to) });
    else if ("side" in fx) setPos({ fx, a: center(fx.side), b: center(fx.side) });
    else setPos(null);
  }, [fx, field, spr]);
  if (!pos) return null;
  const { fx: e, a, b } = pos;
  const at = (p: { x: number; y: number }) => ({ left: p.x, top: p.y });
  const burst = (emoji: string, p: { x: number; y: number }, n = 9, delay = 0) => (
    <div className="fx-burst" style={{ ...at(p), animationDelay: `${delay}ms` }}>
      {Array.from({ length: n }, (_, i) => {
        const ang = (i / n) * Math.PI * 2 + (e.id % 7) * 0.3;
        const d = 46 + ((i * 17 + e.id) % 30);
        return <span key={i} style={{ "--dx": `${Math.cos(ang) * d}px`, "--dy": `${Math.sin(ang) * d}px`, animationDelay: `${delay}ms` } as React.CSSProperties}>{emoji}</span>;
      })}
    </div>
  );
  if (e.kind === "move") {
    const c = typeColor(e.type), emoji = TYPE_PARTICLE[e.type] ?? "✦";
    const style = { "--c": c } as React.CSSProperties;
    if (e.cat === "estado" || e.self) return (
      <div className="fx-layer" style={style} key={e.id}>
        <div className="fx-ring" style={at(e.self ? a : b)} />
        <div className="fx-rise" style={at(e.self ? a : b)}>{[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{emoji}</span>)}</div>
      </div>
    );
    if (e.cat === "especial") return (
      <div className="fx-layer" style={style} key={e.id}>
        <div className="fx-orb" style={{ ...at(a), "--tx": `${b.x - a.x}px`, "--ty": `${b.y - a.y}px` } as React.CSSProperties}><span>{emoji}</span></div>
        <div className="fx-flash" style={{ ...at(b), animationDelay: "420ms" }} />
        {burst(emoji, b, 9, 420)}
      </div>
    );
    return (
      <div className="fx-layer" style={style} key={e.id}>
        <div className="fx-flash" style={{ ...at(b), animationDelay: "260ms" }} />
        <div className="fx-slash" style={{ ...at(b), animationDelay: "240ms" }} />
        {burst(emoji, b, 7, 280)}
      </div>
    );
  }
  if (e.kind === "status") return <div className="fx-layer" key={e.id}>{burst(STATUS_PARTICLE[e.status] ?? "✦", a, 6)}</div>;
  if (e.kind === "heal") return <div className="fx-layer" style={{ "--c": "#5fe08a" } as React.CSSProperties} key={e.id}><div className="fx-ring" style={at(a)} /><div className="fx-rise" style={at(a)}>{[0, 1, 2, 3].map((i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>✚</span>)}</div></div>;
  if (e.kind === "boost") return <div className={`fx-layer`} style={{ "--c": e.up ? "#ff8a5c" : "#5c9dff" } as React.CSSProperties} key={e.id}><div className={`fx-arrows ${e.up ? "up" : "down"}`} style={at(a)}>{[0, 1, 2].map((i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{e.up ? "▲" : "▼"}</span>)}</div></div>;
  return null;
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
    case "move": sfx(fx.cat === "fisico" ? "physical" : fx.cat === "especial" ? "special" : "status"); break;
    case "hit": if (!fx.indirect) sfx("hit"); break;
    case "shake": sfx("crit"); break;
    case "faint": sfx("faint"); break;
    case "switch": sfx("switch"); break;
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

export function BattleBoard({ state, request, canAct, waitingText, onChoose, finished, footer, notice, fx = null, busy = false, scene = "prado" }: {
  state: BState; request: Request | null; canAct: boolean; waitingText: string; onChoose: (c: string) => void;
  finished?: React.ReactNode; footer?: React.ReactNode; notice?: React.ReactNode; fx?: Fx | null; busy?: boolean; scene?: string;
}) {
  const fieldRef = useRef<HTMLElement>(null);
  const p1Ref = useRef<HTMLDivElement>(null);
  const p2Ref = useRef<HTMLDivElement>(null);
  const sprRefs = useRef({ p1: p1Ref, p2: p2Ref }).current;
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
      <section className={`panel b-field scene-${scene} ${fx?.kind === "shake" ? "fx-shake" : ""}`} ref={fieldRef} key={fx?.kind === "shake" ? fx.id : "field"}>
        <BattleBackground scene={scene} />
        {state.weather && WEATHER_CLASS[state.weather] && <div className={`b-weather ${WEATHER_CLASS[state.weather]}`} aria-hidden="true" />}
        <div className="b-top">
          <span className="small b-chip"><b>{state.names.p2 || "Rival"}</b> <span className="b-balls">{Array.from({ length: state.teamSize.p2 }, (_, i) => <i key={i} className={i < p2Fainted ? "fnt" : i < p2Seen ? "seen" : ""} />)}</span></span>
          <span className="b-top-right"><span className="small b-chip">{state.turn ? `Turno ${state.turn}` : SCENES.find((x) => x.id === scene)?.name}{state.weather ? ` · ${state.weather}` : ""}</span><SoundToggle /></span>
        </div>
        <MonCard m={p2} side="p2" fx={fx} sprRef={p2Ref} />
        <MonCard m={p1} side="p1" exact={exact} fx={fx} sprRef={p1Ref} />
        <FxLayer fx={fx} field={fieldRef} spr={sprRefs} />
        {(state.hazards.p1.length > 0 || state.hazards.p2.length > 0) && (
          <div className="small b-hazards b-chip">
            {state.hazards.p2.length > 0 && <span>Lado rival: {state.hazards.p2.map((h) => moveName(h)).join(", ")}</span>}
            {state.hazards.p1.length > 0 && <span>Tu lado: {state.hazards.p1.map((h) => moveName(h)).join(", ")}</span>}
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

export default function BattleView({ setup, playerName, difficulty, onExit, onRematch }: {
  setup: BattleSetup; playerName: string; difficulty: Difficulty; onExit: () => void; onRematch: () => void;
}) {
  const [log, setLog] = useState("");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState(false);
  const [scene] = useState(() => SCENES[Math.floor(Math.random() * SCENES.length)].id);
  const [seed] = useState(() => String(Math.random()));
  const engine = useRef<Engine | null>(null);
  const { state, fx, busy } = useBattlePlayback(log, { onFx: playFxSound });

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

  if (failed) return <section className="panel panel-pad"><p>No se ha podido empezar el combate.</p><button type="button" className="btn" onClick={onExit}>Volver</button></section>;

  return (
    <BattleBoard
      state={state} request={state.request} canAct={!sent && state.winner === null && !loading} fx={fx} busy={busy} scene={scene}
      waitingText={loading ? "Cargando el motor de combate…" : sent ? "Esperando a la IA…" : "Esperando…"}
      onChoose={(c) => { setSent(true); engine.current?.choose(c); }}
      notice={loading ? <p className="muted small b-chip" style={{ textAlign: "center", position: "relative" }}>Cargando el motor de combate…</p> : null}
      finished={done ? (
        <div style={{ textAlign: "center" }}>
          <h2 style={{ margin: "4px 0 6px" }}>{state.winner === playerName ? "¡Has ganado! 🎉" : state.winner === "" ? "Empate" : "Ha ganado la IA"}</h2>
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
