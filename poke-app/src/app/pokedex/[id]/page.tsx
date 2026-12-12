import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPokemon, neighbours } from "@/lib/pokedex-server";
import { GENERATIONS, STAT_LABEL, TYPE_COLOR, artworkUrl, defensiveProfile, formatMultiplier, padDex, spriteUrl, type PokemonDetail } from "@/lib/pokemon";
import TypeBadge from "@/components/TypeBadge";
import Learnset from "@/components/Learnset";
import DexMark from "@/components/DexMark";
import { getLearnset, getMove } from "@/lib/moves-server";
import type { Move } from "@/lib/moves";
import { getSets, getTier } from "@/lib/competitive-server";
import { ROLE_NAME, TIERS } from "@/lib/competitive";
import type { TypeId } from "@/lib/pokemon";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = getPokemon(Number((await params).id));
  return { title: p ? p.name : "Pokémon" };
}

function statColor(v: number) {
  if (v < 50) return "linear-gradient(90deg,#d6334a,#ff5a6e)";
  if (v < 80) return "linear-gradient(90deg,#e8662f,#ff9a4a)";
  if (v < 100) return "linear-gradient(90deg,#e9b100,#ffd447)";
  if (v < 130) return "linear-gradient(90deg,#2fb57a,#4fdc9a)";
  return "linear-gradient(90deg,#2a9fd6,#5cd0ff)";
}

function genderText(rate: number) {
  if (rate === -1) return "Sin género";
  const female = (rate / 8) * 100;
  return `♂ ${(100 - female).toLocaleString("es")} · ♀ ${female.toLocaleString("es")} %`;
}

function EvolutionChain({ p }: { p: PokemonDetail }) {
  if (p.evolution.length <= 1) return <p className="muted small">Este Pokémon no evoluciona.</p>;
  // Agrupamos por etapas (profundidad en la cadena)
  const depth = new Map<number, number>();
  for (const s of p.evolution) depth.set(s.dex, s.from ? (depth.get(s.from) ?? 0) + 1 : 0);
  const stages: PokemonDetail["evolution"][] = [];
  for (const s of p.evolution) (stages[depth.get(s.dex) ?? 0] ??= []).push(s);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      {stages.map((stage, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {i > 0 && <span className="muted" style={{ fontSize: "1.4rem" }}>→</span>}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {stage.map((s) => (
              <Link key={s.dex} href={`/pokedex/${s.dex}`} className="card" style={{ padding: "6px 12px", display: "flex", alignItems: "center", gap: 8, borderColor: s.dex === p.dex ? "var(--red-1)" : undefined }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img loading="lazy" decoding="async" src={spriteUrl(s.dex)} alt="" width={56} height={56} style={{ imageRendering: "pixelated" }} />
                <div>
                  <div style={{ fontWeight: 700 }}>{s.name}</div>
                  {s.how && <div className="muted small">{s.how}</div>}
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Competitive({ id }: { id: number }) {
  const tier = getTier(id);
  const data = getSets(id);
  const info = TIERS.find((t) => t.id === tier);
  return (
    <section className="panel panel-pad dex-block">
      <h2 className="section-title">Competitivo</h2>
      {!tier && !data ? (
        <p className="muted small" style={{ margin: 0 }}>Este Pokémon no se puede usar en el competitivo de 9ª generación (no está en Escarlata y Púrpura o no tiene tier).</p>
      ) : (
        <>
          {info && (
            <p className="small" style={{ marginTop: 0 }}>
              <Link href="/competitivo#tiers" className="pill teal">{tier}</Link> <b style={{ marginLeft: 6 }}>{info.name}.</b> <span className="muted">{info.text}</span>
            </p>
          )}
          {data && (
            <>
              <p className="small muted">Sets de ejemplo de Random Battle de Showdown (nivel {data.level}). Son orientativos: sirven para hacerse una idea de qué movimientos y Teratipos le funcionan.</p>
              <div className="comp-sets">
                {data.sets.map((s, i) => (
                  <article key={i} className="card comp-set">
                    <div style={{ fontWeight: 800 }}>{ROLE_NAME[s.role] ?? s.role}</div>
                    <ul className="small">
                      {s.moves.map((m) => {
                        const mv = typeof m === "number" ? getMove(m) : null;
                        return <li key={String(m)}>{mv ? <Link href={`/movimientos/${mv.id}`} className="move-link">{mv.name}</Link> : String(m)}</li>;
                      })}
                    </ul>
                    <div className="small"><span className="muted">Habilidad:</span> {s.abilities.join(" o ")}</div>
                    {s.tera.length > 0 && (
                      <div className="small" style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center", marginTop: 6 }}>
                        <span className="muted">Teratipo:</span> {s.tera.map((t) => <TypeBadge key={t} type={t as TypeId} small />)}
                      </div>
                    )}
                  </article>
                ))}
              </div>
              <p className="small muted" style={{ marginBottom: 0 }}>Los movimientos de la lista son opciones: en cada combate se eligen cuatro.</p>
            </>
          )}
        </>
      )}
    </section>
  );
}

export default async function PokemonPage({ params }: Params) {
  const p = getPokemon(Number((await params).id));
  if (!p) notFound();
  const { prev, next } = neighbours(p.id);
  const defense = defensiveProfile(p.types);
  const gen = GENERATIONS.find((g) => g.gen === p.gen);
  const total = Object.values(p.stats).reduce((a, b) => a + b, 0);
  const ls = getLearnset(p.id);
  const mv = (id: number) => getMove(id) as Move;
  const learnTabs = ls ? [
    { id: "lv", name: "Por nivel", col: "Nv.", rows: ls.lv.map(([l, id]) => ({ key: `${l}-${id}`, label: l === 0 ? "Evo." : String(l), move: mv(id) })) },
    { id: "tm", name: "Por MT", col: "MT", rows: ls.tm.map(([n, id]) => ({ key: String(id), label: n ? String(n).padStart(3, "0") : "—", move: mv(id) })) },
    { id: "egg", name: "Huevo", col: "", rows: ls.egg.map((id) => ({ key: String(id), label: "", move: mv(id) })) },
    { id: "tutor", name: "Tutor", col: "", rows: ls.tutor.map((id) => ({ key: String(id), label: "", move: mv(id) })) },
  ].map((t) => ({ ...t, rows: t.rows.filter((r) => r.move) })) : [];

  return (
    <main className="container">
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14, gap: 10 }}>
        <Link href="/pokedex" className="muted small">← Pokédex</Link>
        <div style={{ display: "flex", gap: 14 }} className="small">
          {prev && <Link href={`/pokedex/${prev.id}`} className="muted">← {padDex(prev.dex)} <span className="pn-name">{prev.name}</span></Link>}
          {next && <Link href={`/pokedex/${next.id}`} className="muted"><span className="pn-name">{next.name}</span> {padDex(next.dex)} →</Link>}
        </div>
      </div>

      <section className="poster" style={{ "--t1": TYPE_COLOR[p.types[0]], "--t2": TYPE_COLOR[p.types[1] ?? p.types[0]] } as React.CSSProperties}>
        <span className="bigdex" aria-hidden="true">{padDex(p.dex).replace("#", "")}</span>
        <div className="poster-head">
          <div className="label">{padDex(p.dex)} · {gen?.label} · {gen?.name}</div>
          <h1>{p.name}</h1>
          <div className="muted">{p.genus}{p.nameEn !== p.speciesName ? ` · En inglés: ${p.nameEn}` : ""}</div>
          <div style={{ display: "flex", gap: 8, margin: "14px 0", flexWrap: "wrap" }} className="poster-types">
            {p.types.map((t) => <TypeBadge key={t} type={t} />)}
            {p.legendary && <span className="pill teal">Legendario</span>}
            {p.mythical && <span className="pill teal">Singular</span>}
            {p.mega && <span className="pill teal">Megaevolución</span>}
          </div>
          <DexMark dex={p.dex} />
          {p.description && <p style={{ fontStyle: "italic", maxWidth: 520, margin: 0 }}>“{p.description}”</p>}
          <div className="facts">
            <div className="fact"><span>Altura</span><b>{p.height.toLocaleString("es")} m</b></div>
            <div className="fact"><span>Peso</span><b>{p.weight.toLocaleString("es")} kg</b></div>
            <div className="fact"><span>Género</span><b>{genderText(p.genderRate)}</b></div>
            <div className="fact"><span>Captura</span><b>{p.captureRate}</b></div>
          </div>
          {p.forms.length > 1 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 16 }}>
              {p.forms.map((f) => (
                <Link key={f.id} href={`/pokedex/${f.id}`} className={`chip ${f.id === p.id ? "active" : ""}`}>{f.name}</Link>
              ))}
            </div>
          )}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img loading="lazy" decoding="async" className="art" src={artworkUrl(p.id)} alt={p.name} width={340} height={340} />
      </section>

      <div className="dex-trio">
          <section className="panel panel-pad dex-stats">
            <h2 className="section-title">Estadísticas base</h2>
            {(Object.keys(STAT_LABEL) as (keyof typeof STAT_LABEL)[]).map((k) => (
              <div key={k} className="stat-row">
                <span className="muted small">{STAT_LABEL[k]}</span>
                <b>{p.stats[k]}</b>
                <div className="bar"><div style={{ width: `${Math.min(100, (p.stats[k] / 200) * 100)}%`, background: statColor(p.stats[k]) }} /></div>
              </div>
            ))}
            <div className="stat-row" style={{ marginTop: 4 }}>
              <span className="muted small">Total</span><b className="grad-text" style={{ fontWeight: 800 }}>{total}</b>
            </div>
          </section>

          <section className="panel panel-pad dex-compact dex-abil">
            <h2 className="section-title">Habilidades</h2>
            <div className="dex-fill">
            {p.abilities.map((a) => (
              <div key={a.id} className="dex-ability">
                <b>{a.name}</b> {a.hidden && <span className="pill" style={{ marginLeft: 6 }}>Oculta</span>}
                {a.text && <div className="muted small">{a.text}</div>}
              </div>
            ))}
            </div>
          </section>

          {([
            { title: "Debilidades", keys: ["4", "2"] },
            { title: "Resistencias e inmunidades", keys: ["0.5", "0.25", "0"] },
          ] as const).map((g) => (
            <section key={g.title} className="panel panel-pad dex-compact">
              <h2 className="section-title">{g.title}</h2>
              {g.keys.map((k) =>
                defense[k].length ? (
                  <div key={k} className="dex-weak">
                    <span className="small">
                      <b style={{ color: Number(k) > 1 ? "var(--danger)" : Number(k) === 0 ? "var(--muted)" : "var(--ok)" }}>×{formatMultiplier(Number(k))}</b>{" "}
                      <span className="muted">{k === "4" ? "Muy débil" : k === "2" ? "Débil" : k === "0" ? "Inmune" : k === "0.25" ? "Muy resistente" : "Resistente"}</span>
                    </span>
                    <div>{defense[k].map((t) => <TypeBadge key={t} type={t} small />)}</div>
                  </div>
                ) : null,
              )}
              {g.keys.every((k) => !defense[k].length) && <p className="muted small" style={{ margin: 0 }}>Ninguna.</p>}
            </section>
          ))}
      </div>

      <section className="panel panel-pad dex-block">
        <h2 className="section-title">Cadena evolutiva</h2>
        <EvolutionChain p={p} />
      </section>

      <Competitive id={p.id} />

      <section className="panel panel-pad dex-block">
        <h2 className="section-title">Movimientos</h2>
        <Learnset tabs={learnTabs} game={ls?.vg ?? ""} />
      </section>
    </main>
  );
}
