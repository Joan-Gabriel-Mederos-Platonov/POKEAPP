import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { REGIONS, getRegion } from "@/lib/regions";
import { pokemonById, regionalDex } from "@/lib/regions-server";
import { TYPE_COLOR, artworkUrl, spriteUrl, type TypeId } from "@/lib/pokemon";
import TypeBadge from "@/components/TypeBadge";
import RegionMap from "@/components/RegionMap";
import RegionalDex from "@/components/RegionalDex";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return REGIONS.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const r = getRegion((await params).slug);
  return { title: r ? `Región de ${r.name}` : "Región" };
}

function Mon({ id, big = false }: { id: number; big?: boolean }) {
  const p = pokemonById(id);
  if (!p) return null;
  return (
    <Link href={`/pokedex/${p.id}`} className={`region-mon ${big ? "big" : ""}`} title={p.name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={big ? artworkUrl(p.id) : spriteUrl(p.id)} alt="" width={big ? 120 : 72} height={big ? 120 : 72} loading="lazy" />
      <span>{p.name}</span>
    </Link>
  );
}

const typesOf = (t: TypeId | TypeId[]) => (Array.isArray(t) ? t : [t]);

export default async function RegionPage({ params }: Params) {
  const r = getRegion((await params).slug);
  if (!r) notFound();
  const places = new Map(r.places.map((p) => [p.id, p.name]));
  const i = REGIONS.indexOf(r);
  const prev = REGIONS[i - 1], next = REGIONS[i + 1];
  const dex = regionalDex(r.slug);

  return (
    <main className="container">
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14, gap: 10 }} className="small">
        <Link href="/regiones" className="muted">← Regiones</Link>
        <div style={{ display: "flex", gap: 14 }}>
          {prev && <Link href={`/regiones/${prev.slug}`} className="muted">← {prev.name}</Link>}
          {next && <Link href={`/regiones/${next.slug}`} className="muted">{next.name} →</Link>}
        </div>
      </div>

      <section className="poster region-poster" style={{ "--t1": r.color, "--t2": r.color2 } as React.CSSProperties}>
        <span className="bigdex" aria-hidden="true">{r.name.toUpperCase()}</span>
        <div className="poster-head">
          <div className="label">{r.gen}ª generación</div>
          <h1>{r.name}</h1>
          <p style={{ maxWidth: 620, margin: "10px 0 0" }}>{r.summary}</p>
          <div className="facts region-facts">
            <div className="fact"><span>Juegos</span><b>{r.games.join(" · ")}</b></div>
            <div className="fact"><span>Inspirada en</span><b>{r.inspiration}</b></div>
            <div className="fact"><span>Profesor</span><b>{r.professor}</b></div>
            <div className="fact"><span>Villanos</span><b>{r.villains}</b></div>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="art" src={artworkUrl(r.mascot)} alt="" width={300} height={300} />
      </section>

      <div className="grid region-top">
        <section className="panel panel-pad">
          <h2 className="section-title">Mapa</h2>
          <RegionMap region={r} />
          <div className="rm-legend small muted">
            <span><i className="lg gym" /> {r.gymsTitle.split(" (")[0]}</span>
            <span><i className="lg town" /> Pueblo o ciudad</span>
            <span><i className="lg place" /> Lugar destacado</span>
            <span><i className="lg league" /> Liga</span>
            <span><i className="lg sea" /> Ruta por mar</span>
          </div>
          <p className="small muted" style={{ margin: "8px 0 0" }}>Esquema de cómo se conectan los lugares principales; no es el mapa oficial a escala.</p>
        </section>
        <section className="panel panel-pad">
          <h2 className="section-title">Datos curiosos</h2>
          <ul className="cond-list small">{r.facts.map((f) => <li key={f}>{f}</li>)}</ul>
          <h3 style={{ margin: "18px 0 8px" }}>Iniciales</h3>
          <div className="region-mons">{r.starters.map((id) => <Mon key={id} id={id} big />)}</div>
        </section>
      </div>

      <section className="panel panel-pad" style={{ marginTop: 16 }}>
        <h2 className="section-title">{r.gymsTitle}</h2>
        <div className="gym-grid">
          {r.gyms.map((g, n) => {
            const ts = typesOf(g.type);
            return (
              <div key={g.leader} className="gym-card" style={{ "--c": TYPE_COLOR[ts[0]] } as React.CSSProperties}>
                <span className="gym-num mono">{n + 1}</span>
                <div style={{ minWidth: 0 }}>
                  <b>{g.leader}</b>
                  <div className="small muted">{g.at ? places.get(g.at) : g.city}</div>
                  {g.note && <div className="small muted" style={{ fontStyle: "italic" }}>{g.note}</div>}
                </div>
                <div className="gym-types">{ts.map((t) => <TypeBadge key={t} type={t} small />)}</div>
              </div>
            );
          })}
        </div>
        {r.gymsNote && <p className="small muted" style={{ margin: "12px 0 0" }}>{r.gymsNote}</p>}
      </section>

      <div className="grid region-top" style={{ marginTop: 16 }}>
        <section className="panel panel-pad">
          <h2 className="section-title">Alto Mando y campeón</h2>
          {r.elite.length > 0 && (
            <div className="elite-list">
              {r.elite.map((e) => (
                <div key={e.name} className="elite-row"><b>{e.name}</b><TypeBadge type={e.type} small /></div>
              ))}
            </div>
          )}
          {r.eliteNote && <p className="small muted" style={{ margin: r.elite.length ? "10px 0 0" : 0 }}>{r.eliteNote}</p>}
          <div className="champion"><span className="small muted">Campeón</span><b>{r.champion}</b></div>
        </section>
        <section className="panel panel-pad">
          <h2 className="section-title">Legendarios y singulares</h2>
          <div className="region-mons">{r.legends.map((id) => <Mon key={id} id={id} />)}</div>
        </section>
      </div>

      <section className="panel panel-pad" style={{ marginTop: 16 }}>
        <h2 className="section-title">Pokédex regional</h2>
        <RegionalDex dexes={dex} />
      </section>
    </main>
  );
}
