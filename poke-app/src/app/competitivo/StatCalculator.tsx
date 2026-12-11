"use client";
import { useState } from "react";
import baseStats from "@/data/base-stats.json";
import PokemonPicker, { pokemonName } from "@/components/PokemonPicker";
import { EV_MAX, EV_TOTAL, STAT_KEYS, STAT_SHORT, calcStat, type Nature } from "@/lib/competitive";

const BASE = baseStats as Record<string, number[]>;
const zero = () => [0, 0, 0, 0, 0, 0];
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? Math.round(v) : 0));

export default function StatCalculator({ natures }: { natures: Nature[] }) {
  const [id, setId] = useState<number | null>(445);
  const [level, setLevel] = useState(100);
  const [nature, setNature] = useState("jolly");
  const [evs, setEvs] = useState([4, 252, 0, 0, 0, 252]);
  const [ivs, setIvs] = useState([31, 31, 31, 31, 31, 31]);
  const base = id ? BASE[String(id)] : null;
  const nat = natures.find((n) => n.id === nature) ?? null;
  const used = evs.reduce((a, b) => a + b, 0);
  const left = EV_TOTAL - used;

  const setEv = (i: number, v: number) => setEvs((cur) => {
    const others = cur.reduce((a, b, j) => (j === i ? a : a + b), 0);
    const next = [...cur];
    next[i] = clamp(v, 0, Math.min(EV_MAX, EV_TOTAL - others));
    return next;
  });
  const setIv = (i: number, v: number) => setIvs((cur) => cur.map((x, j) => (j === i ? clamp(v, 0, 31) : x)));

  return (
    <div>
      <div className="calc-top">
        <label><span className="label">Pokémon</span><PokemonPicker value={id} onChange={setId} /></label>
        <label><span className="label">Nivel</span>
          <input className="input" type="number" min={1} max={100} value={level} onChange={(e) => setLevel(clamp(Number(e.target.value), 1, 100))} />
        </label>
        <label><span className="label">Naturaleza</span>
          <select className="input" value={nature} onChange={(e) => setNature(e.target.value)}>
            {[...natures].sort((a, b) => a.name.localeCompare(b.name, "es")).map((n) => (
              <option key={n.id} value={n.id}>{n.name}{n.up ? ` (+${STAT_SHORT[n.up]}, −${STAT_SHORT[n.down!]})` : " (neutra)"}</option>
            ))}
          </select>
        </label>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0 14px" }}>
        <button type="button" className="chip" onClick={() => setLevel(50)}>Nivel 50 (VGC)</button>
        <button type="button" className="chip" onClick={() => setLevel(100)}>Nivel 100 (Smogon)</button>
        <button type="button" className="chip" onClick={() => setEvs(zero())}>Quitar EVs</button>
        <button type="button" className="chip" onClick={() => setIvs([31, 31, 31, 31, 31, 31])}>IVs perfectos</button>
      </div>

      {!base ? <p className="muted small">Elige un Pokémon para calcular sus estadísticas.</p> : (
        <div style={{ overflowX: "auto" }}>
          <table className="calc-table">
            <thead><tr><th>Estadística</th><th>Base</th><th>IV</th><th>EV</th><th></th><th>Final</th></tr></thead>
            <tbody>
              {STAT_KEYS.map((k, i) => {
                const v = calcStat(k, base[i], ivs[i], evs[i], level, nat);
                const mark = nat?.up === k ? "up" : nat?.down === k ? "down" : "";
                return (
                  <tr key={k}>
                    <td className={mark}>{STAT_SHORT[k]}{mark === "up" ? " ▲" : mark === "down" ? " ▼" : ""}</td>
                    <td className="mono">{base[i]}</td>
                    <td><input className="input mini" type="number" min={0} max={31} value={ivs[i]} onChange={(e) => setIv(i, Number(e.target.value))} aria-label={`IV de ${STAT_SHORT[k]}`} /></td>
                    <td><input className="input mini" type="number" min={0} max={EV_MAX} step={4} value={evs[i]} onChange={(e) => setEv(i, Number(e.target.value))} aria-label={`EV de ${STAT_SHORT[k]}`} /></td>
                    <td style={{ minWidth: 140 }}><input type="range" min={0} max={EV_MAX} step={4} value={evs[i]} onChange={(e) => setEv(i, Number(e.target.value))} aria-label={`Barra de EV de ${STAT_SHORT[k]}`} /></td>
                    <td className={`mono calc-final ${mark}`}>{v}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="small" style={{ margin: "10px 0 0" }}>
            EVs usados: <b className="mono">{used}</b> / {EV_TOTAL} · <span style={{ color: left === 0 ? "var(--ok)" : "var(--muted)" }}>quedan {left}</span>
            {id && <span className="muted"> · {pokemonName(id)} al nivel {level}</span>}
          </p>
        </div>
      )}
    </div>
  );
}
