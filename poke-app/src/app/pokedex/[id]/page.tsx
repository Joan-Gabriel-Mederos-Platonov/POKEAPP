import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPokemon, neighbours } from "@/lib/pokedex-server";
import { GENERATIONS, STAT_LABEL, artworkUrl, defensiveProfile, formatMultiplier, padDex, spriteUrl, type PokemonDetail } from "@/lib/pokemon";
import TypeBadge from "@/components/TypeBadge";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = getPokemon(Number((await params).id));
  return { title: p ? p.name : "Pokémon" };
}

function statColor(v: number) {
  if (v < 50) return "#f0525f";
  if (v < 80) return "#f59e3b";
  if (v < 100) return "#fac000";
  if (v < 130) return "#5fd38d";
  return "#2bd4bd";
}

function genderText(rate: number) {
  if (rate === -1) return "Sin género";
  const female = (rate / 8) * 100;
  return `♂ ${(100 - female).toLocaleString("es")} % · ♀ ${female.toLocaleString("es")} %`;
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
              <Link key={s.dex} href={`/pokedex/${s.dex}`} className="card" style={{ padding: "6px 12px", display: "flex", alignItems: "center", gap: 8, borderColor: s.dex === p.dex ? "var(--gold)" : undefined }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={spriteUrl(s.dex)} alt="" width={56} height={56} style={{ imageRendering: "pixelated" }} />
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

export default async function PokemonPage({ params }: Params) {
  const p = getPokemon(Number((await params).id));
  if (!p) notFound();
  const { prev, next } = neighbours(p.id);
  const defense = defensiveProfile(p.types);
  const gen = GENERATIONS.find((g) => g.gen === p.gen);
  const total = Object.values(p.stats).reduce((a, b) => a + b, 0);

  return (
    <main className="container">
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14, gap: 10 }}>
        <Link href="/pokedex" className="muted small">← Volver a la Pokédex</Link>
        <div style={{ display: "flex", gap: 14 }} className="small">
          {prev && <Link href={`/pokedex/${prev.id}`} className="muted">← {padDex(prev.dex)} {prev.name}</Link>}
          {next && <Link href={`/pokedex/${next.id}`} className="muted">{next.name} {padDex(next.dex)} →</Link>}
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", alignItems: "start" }}>
        <section className="panel panel-pad" style={{ textAlign: "center" }}>
          <div className="label">{padDex(p.dex)} · {gen?.label} ({gen?.name})</div>
          <h1 style={{ margin: "6px 0 2px" }}>{p.name}</h1>
          <div className="muted">{p.genus}{p.nameEn !== p.speciesName ? ` · En inglés: ${p.nameEn}` : ""}</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={artworkUrl(p.id)} alt={p.name} width={280} height={280} style={{ margin: "10px auto", display: "block" }} />
          <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 12 }}>
            {p.types.map((t) => <TypeBadge key={t} type={t} />)}
          </div>
          {(p.legendary || p.mythical || p.mega) && (
            <div style={{ marginBottom: 12 }}>
              {p.legendary && <span className="pill teal">Legendario</span>} {p.mythical && <span className="pill teal">Singular</span>} {p.mega && <span className="pill teal">Megaevolución</span>}
            </div>
          )}
          {p.description && <p style={{ fontStyle: "italic" }}>“{p.description}”</p>}
          <hr className="divider" />
          <div className="grid" style={{ gridTemplateColumns: "repeat(2, 1fr)", textAlign: "left" }}>
            <div><div className="muted small">Altura</div><b>{p.height.toLocaleString("es")} m</b></div>
            <div><div className="muted small">Peso</div><b>{p.weight.toLocaleString("es")} kg</b></div>
            <div><div className="muted small">Género</div><b>{genderText(p.genderRate)}</b></div>
            <div><div className="muted small">Ratio de captura</div><b>{p.captureRate}</b></div>
          </div>
          {p.forms.length > 1 && (
            <>
              <hr className="divider" />
              <div className="muted small" style={{ marginBottom: 8 }}>Formas</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
                {p.forms.map((f) => (
                  <Link key={f.id} href={`/pokedex/${f.id}`} className={`chip ${f.id === p.id ? "active" : ""}`}>{f.name}</Link>
                ))}
              </div>
            </>
          )}
        </section>

        <div className="grid">
          <section className="panel panel-pad">
            <h2 className="section-title">Estadísticas base</h2>
            {(Object.keys(STAT_LABEL) as (keyof typeof STAT_LABEL)[]).map((k) => (
              <div key={k} style={{ display: "grid", gridTemplateColumns: "90px 40px 1fr", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <span className="muted small">{STAT_LABEL[k]}</span>
                <b>{p.stats[k]}</b>
                <div style={{ background: "var(--input)", borderRadius: 4, height: 10, overflow: "hidden", border: "1px solid var(--border)" }}>
                  <div style={{ width: `${Math.min(100, (p.stats[k] / 200) * 100)}%`, height: "100%", background: statColor(p.stats[k]) }} />
                </div>
              </div>
            ))}
            <div style={{ display: "grid", gridTemplateColumns: "90px 40px 1fr", gap: 10, marginTop: 4 }}>
              <span className="muted small">Total</span><b style={{ color: "var(--gold)" }}>{total}</b>
            </div>
          </section>

          <section className="panel panel-pad">
            <h2 className="section-title">Habilidades</h2>
            {p.abilities.map((a) => (
              <div key={a.id} style={{ marginBottom: 10 }}>
                <b>{a.name}</b> {a.hidden && <span className="pill" style={{ marginLeft: 6 }}>Oculta</span>}
                {a.text && <div className="muted small">{a.text}</div>}
              </div>
            ))}
          </section>

          <section className="panel panel-pad">
            <h2 className="section-title">Debilidades y resistencias</h2>
            {(["4", "2", "0.5", "0.25", "0"] as const).map((k) =>
              defense[k].length ? (
                <div key={k} style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
                  <span style={{ width: 120 }} className="small">
                    <b style={{ color: Number(k) > 1 ? "var(--danger)" : Number(k) === 0 ? "var(--muted)" : "var(--teal)" }}>×{formatMultiplier(Number(k))}</b>{" "}
                    <span className="muted">{k === "4" ? "Muy débil" : k === "2" ? "Débil" : k === "0" ? "Inmune" : k === "0.25" ? "Muy resistente" : "Resistente"}</span>
                  </span>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{defense[k].map((t) => <TypeBadge key={t} type={t} small />)}</div>
                </div>
              ) : null,
            )}
          </section>
        </div>
      </div>

      <section className="panel panel-pad" style={{ marginTop: 14 }}>
        <h2 className="section-title">Cadena evolutiva</h2>
        <EvolutionChain p={p} />
      </section>
    </main>
  );
}
