import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Link from "next/link";
import { STATUS, TERRAIN, VOLATILE, WEATHER, type Condition } from "@/lib/conditions";
import { getMove } from "@/lib/moves-server";
import TypeBadge from "@/components/TypeBadge";

export const metadata: Metadata = { title: "Estados, climas y campos" };

function Card({ c }: { c: Condition }) {
  const moves = (c.moves ?? []).map((id) => getMove(id)).filter((m) => m !== null);
  return (
    <article id={c.id} className="card cond-card" style={{ "--c": c.color } as React.CSSProperties}>
      <div className="cond-head">
        {c.short && <span className="cond-short mono">{c.short}</span>}
        <h3>{c.name}</h3>
        {c.type && <TypeBadge type={c.type} small />}
      </div>
      <p className="small" style={{ margin: "8px 0 10px", fontWeight: 600 }}>{c.summary}</p>
      <ul className="small muted cond-list">{c.effects.map((e) => <li key={e}>{e}</li>)}</ul>
      {c.immune && <p className="small" style={{ margin: "10px 0 0" }}><b>Inmunes:</b> <span className="muted">{c.immune}</span></p>}
      {c.cure && <p className="small" style={{ margin: "6px 0 0" }}><b>Se cura con:</b> <span className="muted">{c.cure}</span></p>}
      {moves.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
          {moves.map((m) => <Link key={m.id} href={`/movimientos/${m.id}`} className="chip">{m.name}</Link>)}
        </div>
      )}
    </article>
  );
}

const SECTIONS = [
  { id: "problemas", title: "Problemas de estado", text: "Solo se puede tener uno a la vez y no se van al cambiar de Pokémon.", list: STATUS },
  { id: "temporales", title: "Estados temporales", text: "Se suman a los problemas de estado y casi todos desaparecen al cambiar de Pokémon.", list: VOLATILE },
  { id: "climas", title: "Climas", text: "Afectan a todo el campo. Solo puede haber uno activo.", list: WEATHER },
  { id: "campos", title: "Campos", text: "Afectan a los Pokémon que tocan el suelo (no a los de tipo Volador ni con Levitación).", list: TERRAIN },
];

export default function ConditionsPage() {
  return (
    <main className="container">
      <PageHeader group="Enciclopedia" title="Estados, climas y campos">Cómo funcionan en la 9ª generación (Escarlata y Púrpura y Showdown).</PageHeader>
      <nav className="jump-nav" aria-label="Ir a">
        {SECTIONS.map((s) => <a key={s.id} href={`#${s.id}`} className="chip">{s.title}</a>)}
      </nav>
      {SECTIONS.map((s) => (
        <section key={s.id} id={s.id} className="block">
          <h2 className="block-title">{s.title}</h2>
          <p className="block-lead">{s.text}</p>
          <div className="cards" style={{ alignItems: "start" }}>
            {s.list.map((c) => <Card key={c.id} c={c} />)}
          </div>
        </section>
      ))}
    </main>
  );
}
