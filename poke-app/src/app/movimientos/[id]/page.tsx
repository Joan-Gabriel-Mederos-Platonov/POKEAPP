import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLearners, getMove } from "@/lib/moves-server";
import { INDEX } from "@/lib/pokedex-server";
import { GENERATIONS, TYPE_COLOR, TYPE_NAME, padDex, spriteUrl } from "@/lib/pokemon";
import { CAT_NAME, dash } from "@/lib/moves";
import TypeBadge from "@/components/TypeBadge";
import CatBadge from "@/components/CatBadge";

type Params = { params: Promise<{ id: string }> };
const BY_ID = new Map(INDEX.map((p) => [p.id, p]));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const m = getMove(Number((await params).id));
  return { title: m ? m.name : "Movimiento" };
}

export default async function MovePage({ params }: Params) {
  const m = getMove(Number((await params).id));
  if (!m) notFound();
  const gen = GENERATIONS.find((g) => g.gen === m.gen);
  const learners = getLearners(m.id).map((id) => BY_ID.get(id)).filter((p) => p !== undefined);
  const extras = [
    m.chance ? `${m.chance} % de probabilidad de efecto` : null,
    m.crit > 0 ? "Índice de golpe crítico alto" : null,
    m.drain > 0 ? `Recupera el ${m.drain} % del daño causado` : null,
    m.drain < 0 ? `El usuario recibe el ${-m.drain} % del daño como retroceso` : null,
    m.heal > 0 ? `Cura el ${m.heal} % de los PS máximos` : null,
    m.hits ? (m.hits[0] === m.hits[1] ? `Golpea ${m.hits[0]} veces` : `Golpea de ${m.hits[0]} a ${m.hits[1]} veces`) : null,
    m.prio !== 0 ? `Prioridad ${m.prio > 0 ? `+${m.prio}` : m.prio}` : null,
  ].filter(Boolean) as string[];

  return (
    <main className="container">
      <div style={{ marginBottom: 14 }}><Link href="/movimientos" className="muted small">← Movimientos</Link></div>

      <section className="poster move-poster" style={{ "--t1": TYPE_COLOR[m.type], "--t2": TYPE_COLOR[m.type] } as React.CSSProperties}>
        <div className="poster-head">
          <div className="label">Movimiento · {gen?.label} · {TYPE_NAME[m.type]}</div>
          <h1>{m.name}</h1>
          <div className="muted">En inglés: {m.nameEn}</div>
          <div className="poster-types" style={{ display: "flex", gap: 8, margin: "14px 0", flexWrap: "wrap" }}>
            <TypeBadge type={m.type} /> <CatBadge cat={m.cat} />
          </div>
          {m.text && <p style={{ fontStyle: "italic", maxWidth: 620, margin: 0 }}>“{m.text}”</p>}
          <div className="facts">
            <div className="fact"><span>Potencia</span><b>{dash(m.power)}</b></div>
            <div className="fact"><span>Precisión</span><b>{m.acc === null ? "—" : `${m.acc} %`}</b></div>
            <div className="fact"><span>PP</span><b>{dash(m.pp)}</b></div>
            <div className="fact"><span>Objetivo</span><b style={{ fontFamily: "var(--font-body)" }}>{m.target || "—"}</b></div>
          </div>
        </div>
      </section>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", alignItems: "start" }}>
        <section className="panel panel-pad">
          <h2 className="section-title">Detalles</h2>
          <ul className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.9 }}>
            <li>Categoría: <b>{CAT_NAME[m.cat]}</b>{m.cat === "fisico" ? " (usa Ataque y Defensa)" : m.cat === "especial" ? " (usa At. Esp. y Def. Esp.)" : " (no causa daño directo)"}</li>
            <li>Apareció en la <b>{gen?.label}</b> ({gen?.name})</li>
            {extras.map((e) => <li key={e}>{e}</li>)}
          </ul>
        </section>
      </div>

      <section className="panel panel-pad" style={{ marginTop: 14 }}>
        <h2 className="section-title">Pokémon que lo aprenden ({learners.length})</h2>
        {learners.length === 0 ? <p className="muted small" style={{ margin: 0 }}>Ningún Pokémon lo aprende en los juegos recientes.</p> : (
          <div className="learners">
            {learners.map((p) => (
              <Link key={p.id} href={`/pokedex/${p.id}`} className="learner" title={`${padDex(p.dex)} ${p.name}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={spriteUrl(p.id)} alt="" width={64} height={64} loading="lazy" style={{ imageRendering: "pixelated" }} />
                <span>{p.name}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
