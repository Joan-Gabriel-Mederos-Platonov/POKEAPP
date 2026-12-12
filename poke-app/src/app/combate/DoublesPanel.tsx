"use client";
// Poke KBT · src/app/combate/DoublesPanel.tsx
// Panel de jugadas de los combates dobles: hay que dar una orden a cada Pokémon activo (jugada + objetivo, o cambio)
// y se envían las dos juntas ("move 1 2, switch 3"). También sirve para elegir qué Pokémon llevar y para los cambios forzados.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { activeMons, type BMon, type BState, type Request } from "@/lib/battle/protocol";
import { TYPE_COLOR, TYPE_NAME, spriteUrl, type TypeId } from "@/lib/pokemon";
import { abilityName, dexIdFromSd, itemName, moveName, moveType, toId } from "@/lib/teams";

const hpColor = (p: number) => (p > 50 ? "var(--ok)" : p > 20 ? "#e9b100" : "var(--danger)");
const typeName = (t: string) => (t === "stellar" ? "Astral" : TYPE_NAME[t as TypeId] ?? t);
const typeColor = (t: string) => (t === "stellar" ? "#5b8bd6" : TYPE_COLOR[t as TypeId] ?? "#888");
/** Movimientos que en dobles exigen elegir objetivo. */
const NEEDS_TARGET = new Set(["normal", "any", "adjacentFoe", "adjacentAlly", "adjacentAllyOrSelf"]);

type SidePoke = { reviving?: boolean; ident: string; details: string; condition: string; active: boolean; item: string; baseAbility: string };
const fainted = (p?: SidePoke) => !p || p.condition.endsWith(" fnt");

/** Qué orden toma un hueco sin que el jugador decida nada (null = hay que preguntar). */
export function autoPick(req: Request, i: number, picks: string[]): string | null {
  const side: SidePoke[] = req.side.pokemon;
  if (req.forceSwitch) {
    if (!req.forceSwitch[i]) return "pass";
    const used = new Set(picks.filter((p) => p.startsWith("switch ")).map((p) => Number(p.slice(7))));
    const rev = !!side[i]?.reviving; // Retorno vital: se elige a quién revivir
    const left = side.some((p, idx) => (rev ? fainted(p) : !p.active && !fainted(p)) && !used.has(idx + 1));
    return left ? null : "pass";
  }
  return fainted(side[i]) ? "pass" : null;
}

function MonCard({ m, label }: { m: BMon | null; label: string }) {
  if (!m) return null;
  const pct = Math.max(0, Math.round((m.hp / m.maxhp) * 100));
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={spriteUrl(m.dexId)} alt="" width={48} height={48} />
      <span className="b-sw-name">{label}</span>
      <span className="b-sw-hp"><i style={{ width: `${pct}%`, background: hpColor(pct) }} /></span>
    </>
  );
}

export default function DoublesPanel({ req, state, onChoose, onUndoChange }: {
  req: Request; state: BState; onChoose: (c: string) => void; onUndoChange?: (n: number) => void;
}) {
  const side: SidePoke[] = req.side.pokemon;
  const prefix = new RegExp(`^${req.side.id}: `);
  const n: number = req.active?.length ?? req.forceSwitch?.length ?? 2;
  const [picks, setPicks] = useState<string[]>([]);
  const [moveSel, setMoveSel] = useState<number | null>(null);
  const [tera, setTera] = useState(false);
  const [order, setOrder] = useState<number[]>([]);
  const sent = useRef(false);

  // Rellena solo los huecos sin decisión (Pokémon debilitados, cambios sin reservas…)
  const full = [...picks];
  while (full.length < n) { const a = autoPick(req, full.length, full); if (a === null) break; full.push(a); }
  const i = full.length;
  const done = !req.teamPreview && i >= n;

  useEffect(() => { onUndoChange?.(picks.length); }, [picks.length, onUndoChange]);
  useEffect(() => {
    if (done && !sent.current) { sent.current = true; onChoose(full.join(", ")); }
  });

  const mine = activeMons(state, "p1");
  const foes = activeMons(state, "p2");
  const slotMon = (idx: number) => mine[idx];
  const used = new Set(full.filter((p) => p.startsWith("switch ")).map((p) => Number(p.slice(7))));
  const teraUsed = full.some((p) => p.includes("terastallize"));

  const back = () => {
    let p = [...picks];
    do { p.pop(); } while (p.length > 0 && autoPick(req, p.length, p) !== null);
    setPicks(p); setMoveSel(null); setTera(false); sent.current = false;
  };
  const push = (c: string) => { setPicks([...full, c]); setMoveSel(null); setTera(false); };

  // —— Elegir qué Pokémon llevar (VGC: 4 de 6) y en qué orden: los dos primeros salen al campo ——
  if (req.teamPreview) {
    const max = Math.min(req.maxChosenTeamSize || side.length, side.length);
    return (
      <>
        <div className="label" style={{ marginBottom: 8 }}>Elige {max} Pokémon · los dos primeros salen al campo ({order.length}/{max})</div>
        <div className="b-switch">
          {side.map((p, idx) => {
            const at = order.indexOf(idx);
            const name = p.ident.replace(prefix, "");
            return (
              <button key={idx} type="button" className={`b-sw ${at >= 0 ? "picked" : ""}`} disabled={at < 0 && order.length >= max}
                onClick={() => setOrder(at >= 0 ? order.filter((x) => x !== idx) : [...order, idx])} title={`${name} · ${abilityName(toId(p.baseAbility))}${p.item ? ` · ${itemName(p.item)}` : ""}`}>
                {at >= 0 && <span className="b-sw-num">{at + 1}</span>}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={spriteUrl(dexIdFromSd(p.details.split(", ")[0]))} alt="" width={48} height={48} />
                <span className="b-sw-name">{name}</span>
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-gold" disabled={order.length !== max} onClick={() => onChoose(`team ${order.map((x) => x + 1).join("")}`)}>Confirmar equipo</button>
          {order.length > 0 && <button type="button" className="btn" onClick={() => setOrder([])}>Empezar de nuevo</button>}
        </div>
      </>
    );
  }
  if (done) return <p className="small muted" style={{ margin: 0 }}>Enviando…</p>;

  const forceSwitch = !!req.forceSwitch;
  const me = slotMon(i);
  const act = req.active?.[i];
  const trapped = !!(act?.trapped || act?.maybeTrapped);
  const revive = forceSwitch && !!side[i]?.reviving;
  const needs = moveSel !== null ? String(act.moves[moveSel].target ?? "") : "";

  // —— Paso 2: elegir objetivo de la jugada ——
  if (!forceSwitch && moveSel !== null && NEEDS_TARGET.has(needs)) {
    const opts: { loc: number; m: BMon; label: string }[] = [];
    if (needs !== "adjacentAlly" && needs !== "adjacentAllyOrSelf") foes.forEach((m, k) => { if (m && !m.fainted) opts.push({ loc: k + 1, m, label: `${m.name} (rival)` }); });
    if (needs !== "adjacentFoe") mine.forEach((m, k) => {
      if (!m || m.fainted) return;
      if (k === i && needs !== "adjacentAllyOrSelf") return;
      if (k !== i || needs === "adjacentAllyOrSelf") opts.push({ loc: -(k + 1), m, label: k === i ? `${m.name} (él mismo)` : `${m.name} (aliado)` });
    });
    const base = `move ${moveSel + 1}`;
    return (
      <>
        <div className="label" style={{ marginBottom: 8 }}>¿A quién ataca {me?.name}?</div>
        <div className="b-switch">
          {opts.map((o) => (
            <button key={o.loc} type="button" className="b-sw" onClick={() => push(`${base} ${o.loc}${tera ? " terastallize" : ""}`)}><MonCard m={o.m} label={o.label} /></button>
          ))}
          {opts.length === 0 && <button type="button" className="b-sw" onClick={() => push(`${base}${tera ? " terastallize" : ""}`)}><span className="b-sw-name">Sin objetivo</span></button>}
        </div>
        <button type="button" className="btn" style={{ marginTop: 10 }} onClick={() => setMoveSel(null)}>Elegir otra jugada</button>
      </>
    );
  }

  // —— Paso 1: jugada o cambio de cada Pokémon ——
  return (
    <>
      <div className="label" style={{ marginBottom: 8, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {me && (/* eslint-disable-next-line @next/next/no-img-element */ <img src={spriteUrl(me.dexId)} alt="" width={36} height={36} style={{ imageRendering: "pixelated" }} />)}
        <span>{revive ? "¿A quién reviven?" : forceSwitch ? `¿Quién sustituye a ${me?.name ?? "tu Pokémon"}?` : `${me?.name ?? "Pokémon"} (${i + 1} de ${n}): ¿qué hace?`}</span>
      </div>
      {!forceSwitch && act && (
        <>
          <div className="b-moves">
            {act.moves.map((m: { id: string; move: string; pp: number; maxpp: number; disabled?: boolean; target?: string }, k: number) => {
              const t = moveType(toId(m.id));
              return (
                <button key={k} type="button" className="b-move" style={{ "--mt": typeColor(t) } as React.CSSProperties} disabled={!!m.disabled || m.pp === 0}
                  onClick={() => (NEEDS_TARGET.has(String(m.target ?? "")) ? setMoveSel(k) : push(`move ${k + 1}${tera ? " terastallize" : ""}`))}>
                  <b>{moveName(toId(m.id))}</b>
                  <span>{typeName(t)}{m.maxpp ? ` · PP ${m.pp}/${m.maxpp}` : ""}</span>
                </button>
              );
            })}
          </div>
          {act.canTerastallize && !teraUsed && (
            <label className="b-teracheck small">
              <input type="checkbox" checked={tera} onChange={(e) => setTera(e.target.checked)} /> Teracristalizar al tipo <b style={{ color: typeColor(toId(act.canTerastallize)) }}>{typeName(toId(act.canTerastallize))}</b>
            </label>
          )}
        </>
      )}
      <div className="label" style={{ margin: "14px 0 8px" }}>{revive ? "Elige un Pokémon debilitado" : forceSwitch ? "Elige quién sale" : trapped ? "No puedes cambiar" : "Cambiar"}</div>
      <div className="b-switch">
        {side.map((p, idx) => {
          const fnt = fainted(p);
          const [hp, max] = p.condition.split(" ")[0].split("/").map(Number);
          const name = p.ident.replace(prefix, "");
          return (
            <button key={idx} type="button" className="b-sw" disabled={revive ? !fnt || used.has(idx + 1) : p.active || fnt || used.has(idx + 1) || (trapped && !forceSwitch)} onClick={() => push(`switch ${idx + 1}`)}
              title={`${name} · ${abilityName(toId(p.baseAbility))}${p.item ? ` · ${itemName(p.item)}` : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={spriteUrl(dexIdFromSd(p.details.split(", ")[0]))} alt="" width={48} height={48} />
              <span className="b-sw-name">{name}</span>
              <span className="b-sw-hp"><i style={{ width: `${fnt ? 0 : Math.round((hp / max) * 100)}%`, background: hpColor((hp / max) * 100) }} /></span>
            </button>
          );
        })}
      </div>
      {picks.length > 0 && <button type="button" className="btn" style={{ marginTop: 10 }} onClick={back}>← Volver al Pokémon anterior</button>}
    </>
  );
}
