"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { gamesApi } from "@/lib/client-api";
import { GENERATIONS, spriteUrl } from "@/lib/pokemon";

type Sp = { id: number; name: string; gen: number; slug: string };
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/♀/g, "f").replace(/♂/g, "m").replace(/[^a-z0-9]/g, "");

export default function Silhouettes({ species }: { species: Sp[] }) {
  const [found, setFound] = useState<Set<number>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [last, setLast] = useState<Sp | null>(null);
  const [gen, setGen] = useState<number | 0>(0);
  const [board, setBoard] = useState<{ name: string; count: number; me: boolean }[]>([]);
  const [saved, setSaved] = useState(true);
  const [dup, setDup] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const byName = useMemo(() => {
    const m = new Map<string, Sp>();
    for (const s of species) m.set(norm(s.name), s);
    for (const s of species) if (!m.has(norm(s.slug))) m.set(norm(s.slug), s); // también vale el nombre en inglés
    return m;
  }, [species]);

  useEffect(() => {
    gamesApi<{ found: number[]; board: typeof board }>("guess").then((r) => {
      if (r.ok) { setFound(new Set(r.found ?? [])); setBoard(r.board ?? []); } else setError(r.error ?? "Error del servidor.");
      setLoaded(true);
    });
  }, []);

  const save = (next: Set<number>) => {
    setSaved(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const r = await gamesApi("guess_save", { found: [...next] });
      if (r.ok) setSaved(true); else setError(r.error ?? "Error del servidor.");
    }, 1200);
  };
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (!saved) { e.preventDefault(); } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saved]);

  const onType = (v: string) => {
    setText(v);
    const s = byName.get(norm(v));
    if (s && !found.has(s.id)) {
      const next = new Set(found); next.add(s.id);
      setFound(next); setLast(s); setText(""); setDup(""); save(next);
      setTimeout(() => document.getElementById(`sil-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
    } else if (s && found.has(s.id)) {
      setDup(s.name);
    } else setDup("");
  };
  const reset = async () => {
    if (!window.confirm("¿Seguro que quieres borrar todo tu progreso y empezar de cero?")) return;
    const r = await gamesApi("guess_reset");
    if (!r.ok) return setError(r.error ?? "Error del servidor.");
    setFound(new Set()); setLast(null); setSaved(true);
  };

  const total = species.length;
  const shownGens = GENERATIONS.filter((g) => !gen || g.gen === gen);

  return (
    <>
      <section className="panel panel-pad sil-bar">
        <div className="sil-count">
          <span className="sil-big">{found.size}</span><span className="muted"> / {total}</span>
          <div className="sil-progress"><i style={{ width: `${(found.size / total) * 100}%` }} /></div>
        </div>
        <input className="input sil-input" value={text} onChange={(e) => onType(e.target.value)} placeholder={loaded ? "Escribe un nombre…" : "Cargando tu progreso…"} disabled={!loaded} autoFocus aria-label="Nombre del Pokémon" />
        <div className="small" style={{ minHeight: 20 }}>
          {dup ? <span style={{ color: "var(--yellow)" }}>Ya tenías a <b>{dup}</b>.</span> : last ? <span style={{ color: "var(--ok)" }}>¡Correcto! <b>{last.name}</b> ✓</span> : <span className="muted">{saved ? "Progreso guardado." : "Guardando…"}</span>}
        </div>
        {error && <p className="small" style={{ color: "var(--danger)", margin: 0 }}>{error}</p>}
      </section>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "14px 0" }}>
        <button type="button" className={`chip ${gen === 0 ? "active" : ""}`} onClick={() => setGen(0)}>Todas</button>
        {GENERATIONS.map((g) => {
          const all = species.filter((s) => s.gen === g.gen);
          const got = all.filter((s) => found.has(s.id)).length;
          return <button key={g.gen} type="button" className={`chip ${gen === g.gen ? "active" : ""}`} onClick={() => setGen(g.gen)}>{g.name} <span style={{ opacity: 0.7, fontWeight: 500 }}>{got}/{all.length}</span></button>;
        })}
      </div>

      {shownGens.map((g) => {
        const list = species.filter((s) => s.gen === g.gen);
        return (
          <section key={g.gen} className="panel panel-pad" style={{ marginBottom: 14 }}>
            <h2 className="section-title">{g.label} · {g.name} <span className="muted small" style={{ fontWeight: 500 }}>{list.filter((s) => found.has(s.id)).length}/{list.length}</span></h2>
            <div className="sil-grid">
              {list.map((s) => {
                const ok = found.has(s.id);
                return (
                  <div key={s.id} id={`sil-${s.id}`} className={`sil-cell ${ok ? "ok" : ""} ${last?.id === s.id ? "new" : ""}`} title={ok ? s.name : `#${s.id}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={spriteUrl(s.id)} alt="" width={64} height={64} loading="lazy" draggable={false} />
                    <span>{ok ? s.name : `#${String(s.id).padStart(4, "0")}`}</span>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", alignItems: "start" }}>
        <section className="panel panel-pad">
          <h2 className="section-title">Clasificación</h2>
          {board.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Aún nadie ha empezado.</p> : (
            <ol className="board">{board.map((b, i) => <li key={i} className={b.me ? "me" : ""}><span>{b.name}</span><b>{b.count}</b></li>)}</ol>
          )}
          <p className="small muted" style={{ marginBottom: 0 }}>Se actualiza al recargar la página.</p>
        </section>
        <section className="panel panel-pad">
          <h2 className="section-title">Empezar de cero</h2>
          <p className="small muted" style={{ marginTop: 0 }}>Borra todos los Pokémon que has adivinado. No se puede deshacer.</p>
          <button type="button" className="btn btn-danger" onClick={reset} disabled={!loaded}>Reiniciar progreso</button>
        </section>
      </div>
    </>
  );
}
