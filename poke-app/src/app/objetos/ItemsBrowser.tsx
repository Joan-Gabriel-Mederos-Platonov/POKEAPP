"use client";
// Poke KBT · src/app/objetos/ItemsBrowser.tsx — objetos con buscador, bolsillos y categorías.
import { useEffect, useMemo, useRef, useState } from "react";
import data from "@/data/items.json";
import { itemSprite, type Item } from "@/lib/moves";

const ALL = data as Item[];
const POCKETS = ["Objetos", "Combate", "Bayas", "Medicinas", "Poké Balls"];
const PAGE = 90;
const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default function ItemsBrowser() {
  const [q, setQ] = useState("");
  const [pocket, setPocket] = useState("");
  const [cat, setCat] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const cats = useMemo(() => [...new Set(ALL.filter((i) => !pocket || i.pocket === pocket).map((i) => i.cat))].sort((a, b) => a.localeCompare(b, "es")), [pocket]);
  const results = useMemo(() => {
    const n = normalize(q.trim());
    return ALL.filter((i) => (!pocket || i.pocket === pocket) && (!cat || i.cat === cat) && (!n || normalize(i.name).includes(n) || i.slug.includes(n) || normalize(i.text).includes(n)));
  }, [q, pocket, cat]);

  const sentinel = useRef<HTMLDivElement>(null);
  const more = results.length > limit;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setLimit((l) => l + PAGE); }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, limit]);
  const reset = (fn: () => void) => { fn(); setLimit(PAGE); };

  return (
    <div>
      <div className="panel panel-pad" style={{ marginBottom: 18 }}>
        <div className="row" style={{ alignItems: "center", marginBottom: 12 }}>
          <input className="input" style={{ flex: 3 }} placeholder="Buscar por nombre o por lo que hace (p. ej. «quemadura»)…" value={q} onChange={(e) => reset(() => setQ(e.target.value))} />
          <select className="input" style={{ flex: 1 }} value={cat} onChange={(e) => reset(() => setCat(e.target.value))}>
            <option value="">Todas las categorías</option>
            {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {POCKETS.map((p) => <button key={p} className={`chip ${pocket === p ? "active" : ""}`} onClick={() => reset(() => { setPocket(pocket === p ? "" : p); setCat(""); })}>{p}</button>)}
          <span className="muted small" style={{ marginLeft: "auto" }}>{results.length} objetos</span>
          <button className="btn-link small" onClick={() => reset(() => { setQ(""); setPocket(""); setCat(""); })}>Limpiar filtros</button>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
        {results.slice(0, limit).map((i) => (
          <article key={i.id} className="card item-card">
            <div className="item-icon">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={itemSprite(i.slug)} alt="" width={40} height={40} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
                <h3 style={{ fontSize: ".98rem" }}>{i.name}</h3>
                <span className="pill" style={{ padding: "1px 8px", fontSize: ".68rem" }}>{i.cat}</span>
              </div>
              <p className="muted small" style={{ margin: "6px 0 0" }}>{i.text}</p>
              {(i.cost > 0 || i.fling) && (
                <div className="mono small muted" style={{ marginTop: 6, fontSize: ".72rem" }}>
                  {i.cost > 0 && <>₽ {i.cost.toLocaleString("es")}</>}{i.cost > 0 && i.fling ? " · " : ""}{i.fling ? `Lanzamiento ${i.fling}` : ""}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
      {more && <div ref={sentinel} style={{ textAlign: "center", marginTop: 18 }}><button className="btn" onClick={() => setLimit(limit + PAGE)}>Cargar más ({results.length - limit} restantes)</button></div>}
      {results.length === 0 && <p className="muted" style={{ textAlign: "center" }}>No hay objetos con esos filtros.</p>}
    </div>
  );
}
