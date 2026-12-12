"use client";
// Poke KBT · src/app/combate/battle-ui.tsx
// Piezas de la interfaz de combate al estilo del cliente de Showdown: cuadro de Pokémon con etiquetas y descripción
// al pasar el ratón, panel de campo, paneles de equipo, menú de ataques con detalles y registro con formato.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import index from "@/data/pokedex-index.json";
import baseStats from "@/data/base-stats.json";
import { STATUS_SHORT, type BMon, type BState, type LogLine, type Request, type Side } from "@/lib/battle/protocol";
import { BOOST_ES, FIELD_LABEL, FIELD_TURNS, SIDE_LABEL, SIDE_TURNS, TERRAIN_NAME, VOLATILE_LABEL } from "@/lib/battle/protocol-text";
import { TYPE_COLOR, TYPE_NAME, defensiveMultiplier, spriteUrl, type TypeId } from "@/lib/pokemon";
import { SD, abilityName, dexIdFromSd, itemName, moveName, toId } from "@/lib/teams";

export const hpColor = (p: number) => (p > 50 ? "var(--ok)" : p > 20 ? "#e9b100" : "var(--danger)");
export const typeName = (t: string) => (t === "stellar" ? "Astral" : TYPE_NAME[t as TypeId] ?? t);
export const typeColor = (t: string) => (t === "stellar" ? "#5b8bd6" : TYPE_COLOR[t as TypeId] ?? "#888");
const STATUS_FULL: Record<string, string> = { brn: "Quemado", par: "Paralizado", slp: "Dormido", frz: "Congelado", psn: "Envenenado", tox: "Gravemente envenenado" };
const CAT_ES: Record<string, string> = { fisico: "Físico", especial: "Especial", estado: "Estado" };
const STAT_KEYS = ["atk", "def", "spa", "spd", "spe"] as const;
const STAT_SHORT: Record<string, string> = { hp: "PS", atk: "Atq", def: "Def", spa: "AtE", spd: "DfE", spe: "Vel" };

const INDEX = new Map<number, { types: TypeId[] }>((index as { id: number; types: TypeId[] }[]).map((e) => [e.id, e]));
const BASE = baseStats as Record<string, number[]>;
export const typesOf = (m: Pick<BMon, "dexId" | "types" | "tera">): string[] =>
  m.types.length ? m.types : m.tera && m.tera !== "stellar" ? [m.tera] : INDEX.get(m.dexId)?.types ?? [];
/** Multiplicador de un ataque de este tipo contra un Pokémon (sin contar habilidades). */
export const effectiveness = (type: string, m: BMon | null) => (m && type !== "stellar" ? defensiveMultiplier(type as TypeId, typesOf(m) as TypeId[]) : 1);
export const effLabel = (x: number) => (x === 0 ? "×0" : x === 0.25 ? "×¼" : x === 0.5 ? "×½" : `×${x}`);

/** Datos de un Pokémon propio según la petición del motor (estadísticas reales, movimientos, objeto…). */
export type OwnPoke = { ident: string; details: string; condition: string; active: boolean; stats?: Record<string, number>; moves: string[]; baseAbility: string; ability?: string; item: string; teraType?: string; terastallized?: string };
export function ownPokes(req: Request | null): Map<string, OwnPoke> {
  const out = new Map<string, OwnPoke>();
  const list: OwnPoke[] | undefined = req?.side?.pokemon;
  if (list) for (const p of list) out.set(p.ident.replace(/^p[12]: /, ""), p);
  return out;
}

const stageMult = (n: number) => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));
/** Rango de una estadística de un rival (sin EVs y sin IVs … con 252 EVs y naturaleza favorable). */
function statRange(dexId: number, level: number, i: number) {
  const b = BASE[String(dexId)]?.[i];
  if (!b) return null;
  const calc = (iv: number, ev: number, nat: number) => Math.floor((Math.floor(((2 * b + iv + Math.floor(ev / 4)) * level) / 100) + 5) * nat);
  return [calc(0, 0, 0.9), calc(31, 252, 1.1)] as const;
}

const TypeChip = ({ t }: { t: string }) => <span className="bt-type" style={{ background: typeColor(t) }}>{typeName(t)}</span>;

/** Descripción emergente de un Pokémon (como el tooltip del cliente de Showdown). */
function MonTip({ m, own, side }: { m: BMon; own?: OwnPoke; side: Side }) {
  const types = typesOf(m);
  const [php, pmax] = own ? own.condition.split(" ")[0].split("/").map(Number) : [0, 0];
  const pct = Math.max(0, Math.round((m.hp / m.maxhp) * 100));
  const abilityId = own ? toId(own.ability || own.baseAbility) : m.ability;
  const possible = !abilityId ? (SD.speciesAbilities[String(m.dexId)] ?? []).map((a) => abilityName(a)).join(" / ") : "";
  const item = own ? own.item : m.item;
  const moves = own ? own.moves : m.moves;
  const spe = !own ? statRange(m.dexId, m.level, 5) : null;
  const boostMult = stageMult(m.boosts.spe ?? 0);
  return (
    <div className="bt-tip" role="tooltip">
      <div className="bt-tip-h"><b>{m.name}</b>{m.species && m.species !== m.name && <span className="muted"> ({m.species})</span>} <span className="muted">Nv. {m.level}</span></div>
      <div className="bt-tip-row">{types.map((t) => <TypeChip key={t} t={t} />)}{m.tera && <span className="bt-type bt-tera" style={{ background: typeColor(m.tera) }}>Tera {typeName(m.tera)}</span>}</div>
      <div className="bt-tip-row small">PS: {own ? `${php}/${pmax} (${pct} %)` : `${pct} %`}{m.status && <> · <b>{STATUS_FULL[m.status] ?? m.status}</b></>}</div>
      <div className="bt-tip-row small">Habilidad: {abilityId ? <b>{abilityName(abilityId)}</b> : <span className="muted">? {possible && `(${possible})`}</span>}</div>
      <div className="bt-tip-row small">Objeto: {item === "-" ? <span className="muted">perdido o gastado</span> : item ? <b>{itemName(item)}</b> : <span className="muted">?</span>}</div>
      {own?.stats ? (
        <div className="bt-tip-row small mono">{STAT_KEYS.map((k) => <span key={k}>{STAT_SHORT[k]} {own.stats![k]}</span>)}</div>
      ) : (
        <div className="bt-tip-row small mono">
          {STAT_KEYS.map((k, j) => { const r = statRange(m.dexId, m.level, j + 1); return r ? <span key={k}>{STAT_SHORT[k]} {r[0]}–{r[1]}</span> : null; })}
        </div>
      )}
      {spe && <div className="bt-tip-row small muted">Velocidad actual: {Math.floor(spe[0] * boostMult)}–{Math.floor(spe[1] * boostMult)}{m.status === "par" ? " (÷2 por parálisis)" : ""}</div>}
      <div className="bt-tip-row small">
        {Object.entries(m.boosts).filter(([, v]) => v).map(([k, v]) => <span key={k} className={`b-boost ${v > 0 ? "up" : "down"}`}>{v > 0 ? "+" : ""}{v} {BOOST_ES[k] ?? k}</span>)}
        {m.vol.map((v) => <span key={v} className="b-boost vol">{VOLATILE_LABEL[v] ?? moveName(v)}</span>)}
      </div>
      <div className="bt-tip-moves small">
        {moves.map((mv, i) => { const id = typeof mv === "string" ? toId(mv) : ""; const t = SD.moves[id]?.[2] ?? "normal"; return <div key={i}><i style={{ background: typeColor(t) }} /> {moveName(id)}</div>; })}
        {!own && Array.from({ length: Math.max(0, 4 - moves.length) }, (_, i) => <div key={`q${i}`} className="muted">· ?</div>)}
      </div>
      {side === "p2" && !own && <div className="small muted">Estadísticas estimadas (0–252 EVs, naturaleza neutra o favorable).</div>}
    </div>
  );
}

/** Cuadro de nombre, vida, estado, cambios de estadísticas y estados pasajeros de un Pokémon activo. */
export function MonInfo({ m, side, own, exact }: { m: BMon | null; side: Side; own?: OwnPoke; exact?: { hp: number; maxhp: number } }) {
  if (!m) return null;
  const pct = Math.max(0, Math.round((m.hp / m.maxhp) * 100));
  const boosts = Object.entries(m.boosts).filter(([, v]) => v);
  return (
    <div className={`b-info b-info-${side} ${m.fainted ? "fnt" : ""}`} tabIndex={0}>
      <div className="b-name"><b>{m.name}</b> <span className="muted small">Nv. {m.level}</span></div>
      <div className="b-hp"><div style={{ width: `${pct}%`, background: hpColor(pct) }} /></div>
      <div className="small" style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
        <span className="mono">{exact ? `${exact.hp}/${exact.maxhp}` : `${pct} %`}</span>
        {m.status && <span className={`b-status ${m.status}`}>{STATUS_SHORT[m.status] ?? m.status}</span>}
        {m.tera && <span className="b-tera" style={{ background: typeColor(m.tera) }}>Tera {typeName(m.tera)}</span>}
        {m.vol.filter((v) => VOLATILE_LABEL[v]).map((v) => <span key={v} className="b-boost vol">{VOLATILE_LABEL[v]}</span>)}
        {boosts.map(([k, v]) => <span key={k} className={`b-boost ${v > 0 ? "up" : "down"}`}>{v > 0 ? "+" : ""}{v} {BOOST_ES[k] ?? k}</span>)}
      </div>
      <MonTip m={m} own={own} side={side} />
    </div>
  );
}

const turnsText = (kind: string, since: number | undefined, turn: number, max?: number) => {
  if (since === undefined || !turn) return "";
  const n = Math.max(1, turn - since + 1);
  return max ? ` ${n}/${max}${n > max ? "+" : ""}` : ` T${n}`;
};

/** Panel de campo: clima, terreno, condiciones globales y de cada lado con capas y turnos. */
export function FieldPanel({ state, spectator }: { state: BState; spectator?: boolean }) {
  const sideName = (s: Side) => (spectator ? state.names[s] || (s === "p1" ? "Jugador 1" : "Jugador 2") : s === "p1" ? "Tu lado" : "Lado rival");
  const chips: { key: string; text: string; cls?: string }[] = [];
  if (state.weather) chips.push({ key: "w", text: `${state.weather[0].toUpperCase()}${state.weather.slice(1)}${turnsText("w", state.since.weather, state.turn, 5)}`, cls: "wx" });
  if (state.terrain) chips.push({ key: "t", text: `${TERRAIN_NAME[state.terrain] ?? state.terrain}${turnsText("t", state.since.terrain, state.turn, 5)}`, cls: "tr" });
  for (const p of state.pseudo) chips.push({ key: `f${p}`, text: `${FIELD_LABEL[p] ?? moveName(p)}${turnsText("f", state.since[`f:${p}`], state.turn, FIELD_TURNS[p])}`, cls: "fd" });
  const sides = (["p2", "p1"] as Side[]).map((s) => ({ s, items: state.hazards[s].map((id) => ({ id, layers: state.layers[s][id] ?? 1 })) })).filter((x) => x.items.length);
  if (!chips.length && !sides.length) return null;
  return (
    <div className="b-fieldpanel small">
      {chips.map((c) => <span key={c.key} className={`b-chip bf ${c.cls ?? ""}`}>{c.text}</span>)}
      {sides.map(({ s, items }) => (
        <span key={s} className="b-chip bf side">
          <b>{sideName(s)}:</b> {items.map(({ id, layers }) => `${SIDE_LABEL[id] ?? moveName(id)}${layers > 1 ? ` ×${layers}` : ""}${turnsText("s", state.since[`${s}:${id}`], state.turn, SIDE_TURNS[id])}`).join(", ")}
        </span>
      ))}
    </div>
  );
}

/** Fila con el equipo de un bando: vivos, debilitados, estado y vida; los que no se han visto salen como bolas. */
export function TeamStrip({ state, side, own, label }: { state: BState; side: Side; own?: Map<string, OwnPoke>; label: string }) {
  const known = Object.values(state.mons[side]);
  const items: { key: string; dex: number; pct: number; fnt: boolean; status: string; active: boolean; title: string }[] = [];
  if (own && own.size) {
    for (const [name, p] of own) {
      const [hp, max] = p.condition.split(" ")[0].split("/").map(Number);
      const fnt = p.condition.endsWith(" fnt") || hp === 0;
      const status = p.condition.split(" ")[1] ?? "";
      items.push({ key: name, dex: dexIdFromSd(p.details.split(", ")[0]), pct: fnt ? 0 : Math.round((hp / (max || 1)) * 100), fnt, status: status === "fnt" ? "" : status, active: p.active, title: `${name} · ${fnt ? "debilitado" : `${Math.round((hp / (max || 1)) * 100)} %`}${p.item ? ` · ${itemName(p.item)}` : ""}` });
    }
  } else {
    const act = new Set(state.slots[side].filter(Boolean));
    for (const m of known) items.push({ key: m.key, dex: m.dexId, pct: m.fainted ? 0 : Math.round((m.hp / m.maxhp) * 100), fnt: m.fainted, status: m.status, active: act.has(m.key), title: `${m.name} · ${m.fainted ? "debilitado" : `${Math.round((m.hp / m.maxhp) * 100)} %`}` });
  }
  const unknown = Math.max(0, state.teamSize[side] - items.length);
  const left = items.filter((i) => !i.fnt).length + unknown;
  return (
    <div className="bt-team">
      <span className="bt-team-l small"><b>{label}</b> <span className="muted">{left} en pie</span></span>
      <span className="bt-team-i">
        {items.map((i) => (
          <span key={i.key} className={`bt-mon ${i.fnt ? "fnt" : ""} ${i.active ? "act" : ""}`} title={i.title}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={spriteUrl(i.dex)} alt={i.key} width={32} height={32} />
            <i className="bt-mon-hp"><b style={{ width: `${i.pct}%`, background: hpColor(i.pct) }} /></i>
            {i.status && <em className={`b-status ${i.status}`}>{STATUS_SHORT[i.status] ?? i.status}</em>}
          </span>
        ))}
        {Array.from({ length: unknown }, (_, k) => <span key={`u${k}`} className="bt-mon unk" title="Sin ver todavía">●</span>)}
      </span>
    </div>
  );
}

// ---- Menú de ataques ----
type MoveInfo = { power: number | null; acc: number | null; pp: number };
let moveDataPromise: Promise<Record<string, MoveInfo>> | null = null;
const loadMoveData = () => (moveDataPromise ??= import("@/data/moves.json").then((m) => {
  const out: Record<string, MoveInfo> = {};
  for (const e of (m.default ?? m) as { nameEn: string; power: number | null; acc: number | null; pp: number }[]) out[toId(e.nameEn)] = { power: e.power, acc: e.acc, pp: e.pp };
  return out;
}));
export function useMoveData() {
  const [d, setD] = useState<Record<string, MoveInfo>>({});
  useEffect(() => { let on = true; loadMoveData().then((x) => { if (on) setD(x); }); return () => { on = false; }; }, []);
  return d;
}

export type Gimmick = "" | "tera" | "mega" | "dynamax" | "zmove";
export type MoveSlot = { id: string; move: string; pp: number; maxpp: number; disabled?: boolean; target?: string };

/** Por qué no se puede usar un movimiento (Choice, Mofa, Otra Vez…), si se puede deducir. */
function disabledWhy(m: MoveSlot, mon: BMon | null, own: OwnPoke | undefined, cat: string): string {
  if (m.pp === 0) return "Sin PP";
  if (!m.disabled) return "";
  const v = mon?.vol ?? [];
  if (v.includes("taunt") && cat === "estado") return "Bloqueado por Mofa";
  if (v.includes("encore")) return "Bloqueado por Otra Vez";
  if (v.includes("disable")) return "Anulado";
  if (v.includes("torment")) return "Tormento: no se repite";
  if (v.includes("healblock")) return "Anticura";
  if (own && /^choice/.test(own.item)) return `Bloqueado por ${itemName(own.item)}`;
  if (own?.item === "assaultvest" && cat === "estado") return "Chaleco Asalto";
  return "No disponible";
}

export function MoveGrid({ moves, mon, own, foe, gimmick, zMoves, onPick }: {
  moves: MoveSlot[]; mon: BMon | null; own?: OwnPoke; foe: BMon | null; gimmick: Gimmick; zMoves?: ({ move: string; target: string } | null)[]; onPick: (i: number) => void;
}) {
  const data = useMoveData();
  return (
    <div className="b-moves">
      {moves.map((m, i) => {
        const id = toId(m.id);
        const row = SD.moves[id];
        const type = (gimmick === "tera" && false) ? "" : row?.[2] ?? "normal";
        const cat = row?.[3] ?? "estado";
        const info = data[id];
        const power = row?.[4] || info?.power || 0;
        const eff = cat !== "estado" ? effectiveness(type, foe) : 1;
        const why = disabledWhy(m, mon, own, cat);
        const z = gimmick === "zmove" ? zMoves?.[i] : null;
        const off = !!m.disabled || m.pp === 0 || (gimmick === "zmove" && !z);
        return (
          <button key={i} type="button" className="b-move" style={{ "--mt": typeColor(type) } as React.CSSProperties} disabled={off} onClick={() => onPick(i)}
            title={`${moveName(id)} · ${typeName(type)} · ${CAT_ES[cat] ?? cat}${power ? ` · Potencia ${power}` : ""}${info?.acc ? ` · Precisión ${info.acc}` : info && cat !== "estado" ? " · No falla" : ""}${why ? ` · ${why}` : ""}`}>
            <b>{z ? z.move : moveName(id)}</b>
            <span>{typeName(type)} · {CAT_ES[cat] ?? cat}{m.maxpp ? ` · PP ${m.pp}/${m.maxpp}` : ""}</span>
            <span className="bt-mv-meta">
              {power ? <>Pot. {power}</> : null}{info?.acc ? <>{power ? " · " : ""}Prec. {info.acc}</> : null}
              {eff !== 1 && <em className={`bt-eff ${eff > 1 ? "up" : eff === 0 ? "zero" : "down"}`}>{effLabel(eff)}</em>}
            </span>
            {why && <span className="bt-mv-why">{why}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Casillas Mega / Dynamax / Movimiento Z / Teracristalización según lo que permita el motor. */
export function GimmickPicker({ act, gimmick, setGimmick }: { act: any; gimmick: Gimmick; setGimmick: (g: Gimmick) => void }) {
  const opts: { g: Gimmick; label: React.ReactNode }[] = [];
  if (act?.canMegaEvo) opts.push({ g: "mega", label: "Megaevolucionar" });
  if (act?.canUltraBurst) opts.push({ g: "mega", label: "Ultraexplosión" });
  if (act?.canZMove) opts.push({ g: "zmove", label: "Movimiento Z" });
  if (act?.canDynamax) opts.push({ g: "dynamax", label: "Dynamax" });
  if (act?.canTerastallize) opts.push({ g: "tera", label: <>Teracristalizar al tipo <b style={{ color: typeColor(toId(act.canTerastallize)) }}>{typeName(toId(act.canTerastallize))}</b></> });
  if (!opts.length) return null;
  return <div className="b-gimmicks">{opts.map((o) => <label key={o.g} className="b-teracheck small"><input type="checkbox" checked={gimmick === o.g} onChange={(e) => setGimmick(e.target.checked ? o.g : "")} /> {o.label}</label>)}</div>;
}
export const gimmickSuffix = (g: Gimmick) => (g === "tera" ? " terastallize" : g === "mega" ? " mega" : g === "dynamax" ? " dynamax" : g === "zmove" ? " zmove" : "");

// ---- Registro ----
export function BattleLog({ lines, logRef }: { lines: LogLine[]; logRef: React.RefObject<HTMLDivElement | null> }) {
  const [compact, setCompact] = useState(false);
  const shown = useMemo(() => (compact ? lines.filter((l) => l.kind !== "minor") : lines), [lines, compact]);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [shown.length, logRef]);
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <h2 className="section-title" style={{ margin: 0 }}>Registro</h2>
        <label className="small muted b-teracheck" style={{ margin: 0 }}><input type="checkbox" checked={compact} onChange={(e) => setCompact(e.target.checked)} /> Resumido</label>
      </div>
      <div className="b-log" ref={logRef}>
        {shown.map((l, i) => <div key={i} className={`b-line ${l.kind ?? ""}`}>{l.text}</div>)}
      </div>
    </>
  );
}

// ---- Post-combate: exportar el registro y la repetición ----
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
/** El protocolo sin las peticiones (que llevan datos privados del equipo) para guardarlo como repetición. */
export const replayText = (raw: string) => raw.split("\n").filter((l) => l.startsWith("|") && !l.startsWith("|request|") && !l.startsWith("|error|")).join("\n");

export function ExportTools({ state, raw }: { state: BState; raw: string }) {
  const [copied, setCopied] = useState(false);
  const text = state.log.map((l) => (l.kind === "turn" ? `\n== ${l.text} ==` : l.text)).join("\n").trim();
  return (
    <div className="b-export">
      <button type="button" className="btn" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { download(`poke-kbt-${stamp()}.txt`, text); } }}>{copied ? "¡Copiado!" : "Copiar registro"}</button>
      <button type="button" className="btn" onClick={() => download(`poke-kbt-${stamp()}.txt`, text)}>Descargar registro</button>
      {raw && <button type="button" className="btn" onClick={() => download(`poke-kbt-${stamp()}.replay.log`, replayText(raw))}>Guardar repetición</button>}
    </div>
  );
}
