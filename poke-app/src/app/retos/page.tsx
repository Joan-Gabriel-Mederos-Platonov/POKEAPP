import type { Metadata } from "next";
import Link from "next/link";
import { CHALLENGES } from "@/lib/challenges";
import { RANDOMIZER } from "@/lib/hackroms";
import { artworkUrl } from "@/lib/pokemon";
import Difficulty from "@/components/Difficulty";
import RulesBuilder from "@/components/RulesBuilder";

export const metadata: Metadata = { title: "Retos" };

export default function ChallengesPage() {
  return (
    <main className="container">
      <div className="label">Jugar de otra forma</div>
      <h1 style={{ margin: "6px 0 8px" }}>Retos</h1>
      <p className="muted" style={{ marginTop: 0 }}>Nuzlocke, Soul Link, Monotipo, Genlocke… Qué es cada reto, sus reglas y consejos. Abajo tienes un generador para preparar las reglas de vuestra partida.</p>
      <nav style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "16px 0 26px" }}>
        {CHALLENGES.map((c) => <a key={c.id} href={`#${c.id}`} className="chip">{c.name}</a>)}
        <a href="#generador" className="chip active">Generador de reglas</a>
      </nav>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", alignItems: "start" }}>
        {CHALLENGES.map((c) => (
          <article key={c.id} id={c.id} className="card challenge-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="challenge-art" src={artworkUrl(c.mascot)} alt="" width={110} height={110} loading="lazy" />
            <div className="small muted" style={{ display: "flex", gap: 10, alignItems: "center" }}><Difficulty level={c.level} /> {c.players}</div>
            <h2 style={{ margin: "8px 0 6px", fontSize: "1.45rem" }}>{c.name}</h2>
            <p className="small" style={{ margin: "0 0 12px", fontWeight: 600, maxWidth: "78%" }}>{c.summary}</p>
            <h3 className="mini-title">Reglas</h3>
            <ol className="small cond-list">{c.rules.map((r) => <li key={r}>{r}</li>)}</ol>
            <h3 className="mini-title">Consejos</h3>
            <ul className="small muted cond-list">{c.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            {c.id === "randomlocke" && (
              <p className="small" style={{ margin: "12px 0 0" }}><a href={RANDOMIZER.url} target="_blank" rel="noopener noreferrer" className="move-link">↗ {RANDOMIZER.label}</a></p>
            )}
          </article>
        ))}
      </div>

      <section id="generador" className="panel panel-pad" style={{ marginTop: 28, scrollMarginTop: 80 }}>
        <h2 className="section-title">Generador de reglas</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Elige el reto y las cláusulas y copia el texto para pegarlo en el Discord. Las marcadas con 🔥 son las del modo Hardcore.</p>
        <RulesBuilder />
      </section>
      <p className="small muted" style={{ marginTop: 16 }}>¿Buscas un juego para el reto? Mira los <Link href="/hackroms" className="move-link">hackroms</Link>: muchos están pensados para Nuzlocke.</p>
    </main>
  );
}
