"use client";
import { useMemo, useState } from "react";
import type { Hackrom } from "@/lib/hackroms";
import { artworkUrl } from "@/lib/pokemon";
import Difficulty from "@/components/Difficulty";

export default function HackromsBrowser({ list }: { list: Hackrom[] }) {
  const bases = useMemo(() => [...new Set(list.map((h) => h.base))], [list]);
  const [base, setBase] = useState("");
  const [nuz, setNuz] = useState(false);
  const shown = list.filter((h) => (!base || h.base === base) && (!nuz || h.nuzlocke));
  return (
    <>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18, alignItems: "center" }}>
        <button className={`chip ${!base ? "active" : ""}`} onClick={() => setBase("")}>Todos</button>
        {bases.map((b) => <button key={b} className={`chip ${base === b ? "active" : ""}`} onClick={() => setBase(base === b ? "" : b)}>{b}</button>)}
        <label className="small" style={{ display: "inline-flex", gap: 6, alignItems: "center", marginLeft: "auto" }}>
          <input type="checkbox" checked={nuz} onChange={() => setNuz(!nuz)} /> Buenos para Nuzlocke
        </label>
      </div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", alignItems: "start" }}>
        {shown.map((h) => (
          <article key={h.id} className="card hack-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="challenge-art" src={artworkUrl(h.mascot)} alt="" width={96} height={96} loading="lazy" />
            <div className="small muted" style={{ display: "flex", gap: 10, alignItems: "center" }}><Difficulty level={h.level} /> Base: {h.base}</div>
            <h2 style={{ margin: "8px 0 2px", fontSize: "1.3rem", maxWidth: "78%" }}>{h.name}</h2>
            <div className="small muted" style={{ marginBottom: 10, maxWidth: "74%" }}>{h.author ? `De ${h.author} · ` : ""}{h.gens}</div>
            <p className="small" style={{ margin: "0 0 10px", maxWidth: "86%" }}>{h.summary}</p>
            <ul className="small muted cond-list">{h.features.map((f) => <li key={f}>{f}</li>)}</ul>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "12px 0" }}>
              {h.nuzlocke && <span className="pill teal">Nuzlocke</span>}
              {h.tags.map((t) => <span key={t} className="pill">{t}</span>)}
            </div>
            {h.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="btn hack-link">↗ {l.label}</a>
            ))}
          </article>
        ))}
      </div>
    </>
  );
}
