"use client";
// Poke KBT · src/components/Learnset.tsx — movimientos que aprende un Pokémon, por pestañas.
import Link from "next/link";
import { useState } from "react";
import { dash, type Move } from "@/lib/moves";
import TypeBadge from "./TypeBadge";
import CatBadge from "./CatBadge";

type Row = { key: string; label: string; move: Move };
type Tab = { id: string; name: string; rows: Row[]; col: string };

export default function Learnset({ tabs, game }: { tabs: Tab[]; game: string }) {
  const visible = tabs.filter((t) => t.rows.length);
  const [tab, setTab] = useState(visible[0]?.id ?? "");
  const cur = visible.find((t) => t.id === tab) ?? visible[0];
  if (!cur) return <p className="muted small" style={{ margin: 0 }}>No hay datos de movimientos para este Pokémon.</p>;
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
        <div className="tabbar" style={{ marginBottom: 0 }}>
          {visible.map((t) => <button key={t.id} className={t.id === cur.id ? "active" : ""} onClick={() => setTab(t.id)}>{t.name} <span className="muted mono small">{t.rows.length}</span></button>)}
        </div>
        <span className="muted small">Datos de {game}</span>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="data moves-table">
          <thead><tr>{cur.col && <th className="num">{cur.col}</th>}<th>Movimiento</th><th>Tipo</th><th>Cat.</th><th className="num">Pot.</th><th className="num">Prec.</th><th className="num">PP</th></tr></thead>
          <tbody>
            {cur.rows.map((r) => (
              <tr key={r.key}>
                {cur.col && <td className="num mono muted">{r.label}</td>}
                <td><Link href={`/movimientos/${r.move.id}`} className="move-link">{r.move.name}</Link></td>
                <td><TypeBadge type={r.move.type} small /></td>
                <td><CatBadge cat={r.move.cat} /></td>
                <td className="num mono">{dash(r.move.power)}</td>
                <td className="num mono">{r.move.acc === null ? "—" : `${r.move.acc}%`}</td>
                <td className="num mono">{dash(r.move.pp)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
