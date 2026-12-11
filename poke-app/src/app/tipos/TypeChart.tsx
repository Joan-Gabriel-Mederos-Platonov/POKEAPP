"use client";
import { useState } from "react";
import { EFFICACY, TYPES, TYPE_COLOR, TYPE_NAME, defensiveProfile, formatMultiplier, type TypeId } from "@/lib/pokemon";
import TypeBadge from "@/components/TypeBadge";

const CELL: Record<string, { bg: string; fg: string }> = {
  "2": { bg: "#2fb57a", fg: "#fff" },
  "0.5": { bg: "#d6334a", fg: "#fff" },
  "0": { bg: "#06050b", fg: "#9b96ad" },
};

const LEGEND = [
  { m: "2", label: "Súper eficaz (×2)" },
  { m: "1", label: "Eficaz / daño normal (×1)" },
  { m: "0.5", label: "Poco eficaz (×½)" },
  { m: "0", label: "No afecta (×0)" },
];

export default function TypeChart() {
  const [hover, setHover] = useState<{ a: TypeId | null; d: TypeId | null }>({ a: null, d: null });
  const [defenders, setDefenders] = useState<TypeId[]>(["fire", "flying"]);
  const [attacker, setAttacker] = useState<TypeId>("water");
  const profile = defensiveProfile(defenders);
  const offense = TYPES.map((t) => ({ t: t.id, m: EFFICACY[attacker][t.id] ?? 1 }));
  const toggleDef = (t: TypeId) => setDefenders((d) => (d.includes(t) ? d.filter((x) => x !== t) : [...d, t].slice(-2)));

  return (
    <div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 14 }}>
        {LEGEND.map((l) => (
          <span key={l.m} className="small" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 16, height: 16, borderRadius: 3, background: CELL[l.m]?.bg ?? "var(--panel-2)", border: "1px solid var(--border)" }} />{l.label}
          </span>
        ))}
      </div>

      <div className="panel" style={{ overflowX: "auto", padding: 12 }}>
        <table style={{ borderCollapse: "separate", borderSpacing: 2, margin: "0 auto" }} onMouseLeave={() => setHover({ a: null, d: null })}>
          <thead>
            <tr>
              <th className="small muted" style={{ textAlign: "right", paddingRight: 6, fontWeight: 500 }}>Ataque ↓ / Defensa →</th>
              {TYPES.map((d) => (
                <th key={d.id} title={d.name} style={{ padding: 0 }}>
                  <div style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", background: TYPE_COLOR[d.id], color: "#fff", fontSize: ".7rem", fontWeight: 700, padding: "6px 2px", borderRadius: 6, opacity: hover.d && hover.d !== d.id ? 0.45 : 1, textShadow: "0 1px 1px rgba(0,0,0,.4)" }}>
                    {d.name.toUpperCase()}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {TYPES.map((a) => (
              <tr key={a.id}>
                <th style={{ padding: 0, textAlign: "right", opacity: hover.a && hover.a !== a.id ? 0.45 : 1 }}><TypeBadge type={a.id} small /></th>
                {TYPES.map((d) => {
                  const m = EFFICACY[a.id][d.id] ?? 1;
                  const style = CELL[String(m)];
                  const dim = (hover.a || hover.d) && hover.a !== a.id && hover.d !== d.id;
                  return (
                    <td key={d.id} onMouseEnter={() => setHover({ a: a.id, d: d.id })}
                      title={`${TYPE_NAME[a.id]} contra ${TYPE_NAME[d.id]}: ×${formatMultiplier(m)}`}
                      style={{ width: 32, height: 28, textAlign: "center", fontWeight: 700, fontSize: ".85rem", borderRadius: 6, cursor: "default", fontFamily: "var(--font-mono)",
                        background: style?.bg ?? "var(--panel-2)", color: style?.fg ?? "var(--muted)", opacity: dim ? 0.35 : 1,
                        outline: hover.a === a.id && hover.d === d.id ? "2px solid var(--yellow)" : "none" }}>
                      {m === 1 ? "" : formatMultiplier(m)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", marginTop: 18 }}>
        <section className="panel panel-pad">
          <h2 className="section-title">Calculadora defensiva</h2>
          <p className="muted small" style={{ marginTop: 0 }}>Elige uno o dos tipos para ver qué le afecta a un Pokémon así.</p>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 14 }}>
            {TYPES.map((t) => (
              <button key={t.id} onClick={() => toggleDef(t.id)} style={{ border: "none", background: "none", padding: 0, cursor: "pointer", borderRadius: 999, outlineOffset: 2, opacity: defenders.includes(t.id) ? 1 : 0.35, outline: defenders.includes(t.id) ? "2px solid var(--teal)" : "none" }}>
                <TypeBadge type={t.id} small />
              </button>
            ))}
          </div>
          {defenders.length === 0 ? <p className="muted small">Elige al menos un tipo.</p> : (
            (["4", "2", "0.5", "0.25", "0"] as const).map((k) => (
              <div key={k} style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 8, flexWrap: "wrap" }}>
                <b style={{ width: 44, color: Number(k) > 1 ? "var(--danger)" : Number(k) === 0 ? "var(--muted)" : "var(--ok)" }}>×{formatMultiplier(Number(k))}</b>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {profile[k].length ? profile[k].map((t) => <TypeBadge key={t} type={t} small />) : <span className="muted small">Ninguno</span>}
                </div>
              </div>
            ))
          )}
        </section>

        <section className="panel panel-pad">
          <h2 className="section-title">Calculadora ofensiva</h2>
          <p className="muted small" style={{ marginTop: 0 }}>Elige el tipo de un ataque para ver contra qué es eficaz.</p>
          <select className="input" value={attacker} onChange={(e) => setAttacker(e.target.value as TypeId)} style={{ marginBottom: 14 }}>
            {TYPES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          {([[2, "Súper eficaz contra"], [0.5, "Poco eficaz contra"], [0, "No afecta a"]] as const).map(([m, label]) => (
            <div key={m} style={{ marginBottom: 10 }}>
              <div className="small" style={{ marginBottom: 4 }}><b>{label}</b></div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {offense.filter((o) => o.m === m).map((o) => <TypeBadge key={o.t} type={o.t} small />)}
                {!offense.some((o) => o.m === m) && <span className="muted small">Ninguno</span>}
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
