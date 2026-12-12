"use client";
// Poke KBT · src/app/habilidades/AbilitiesBrowser.tsx — lista de habilidades con buscador, filtro por generación y Pokémon que las tienen.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { GENERATIONS } from "@/lib/pokemon";

type Ability = { id: number; slug: string; name: string; nameEn: string; gen: number; text: string; normal: number[]; hidden: number[] };
const PAGE = 60;
const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default function AbilitiesBrowser({ abilities, names }: { abilities: Ability[]; names: Record<string, string> }) {
  const [q, setQ] = useState("");
  const [gen, setGen] = useState(0);
  const [onlyHidden, setOnlyHidden] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<number | null>(null);

  const results = useMemo(() => {
    const n = normalize(q.trim());
    return abilities.filter((a) =>
      (!gen || a.gen === gen) && (!onlyHidden || a.hidden.length > 0) &&
      (!n || normalize(a.name).includes(n) || normalize(a.nameEn).includes(n) || normalize(a.text).includes(n)));
  }, [abilities, q, gen, onlyHidden]);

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

  const mons = (ids: number[]) => ids.map((id) => <Link key={id} href={`/pokedex/${id}`} className="learner">{names[id] ?? `#${id}`}</Link>);

  return (
    <div>
      <div className="panel panel-pad" style={{ marginBottom: 18 }}>
        <div className="row" style={{ alignItems: "center", marginBottom: 12 }}>
          <input className="input" style={{ flex: 3 }} placeholder="Buscar por nombre, en inglés o por lo que hace…" value={q} onChange={(e) => reset(() => setQ(e.target.value))} />
          <select className="input" style={{ flex: 1 }} value={gen} onChange={(e) => reset(() => setGen(Number(e.target.value)))} aria-label="Generación">
            <option value={0}>Todas las generaciones</option>
            {GENERATIONS.map((g) => <option key={g.gen} value={g.gen}>Gen {g.gen} · {g.name}</option>)}
          </select>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className={`chip ${onlyHidden ? "active" : ""}`} onClick={() => reset(() => setOnlyHidden(!onlyHidden))}>Con habilidad oculta</button>
          <span className="muted small" style={{ marginLeft: "auto" }}>{results.length} habilidades</span>
          <button className="btn-link small" onClick={() => reset(() => { setQ(""); setGen(0); setOnlyHidden(false); })}>Limpiar filtros</button>
        </div>
      </div>

      <div className="cards cards-sm">
        {results.slice(0, limit).map((a) => {
          const isOpen = open === a.id;
          return (
            <section key={a.id} className="panel panel-pad">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{a.name}</h2>
                <span className="small muted">Gen {a.gen}</span>
              </div>
              <div className="small muted">{a.nameEn}</div>
              <p className="small" style={{ margin: "8px 0" }}>{a.text || "Sin descripción en español."}</p>
              <button type="button" className="btn-link small" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : a.id)}>
                {isOpen ? "Ocultar Pokémon" : `Ver Pokémon (${a.normal.length + a.hidden.length})`}
              </button>
              {isOpen && (
                <div style={{ marginTop: 10 }}>
                  {a.normal.length > 0 && <><div className="label">Habilidad normal</div><div className="learners">{mons(a.normal)}</div></>}
                  {a.hidden.length > 0 && <><div className="label" style={{ marginTop: 8 }}>Habilidad oculta</div><div className="learners">{mons(a.hidden)}</div></>}
                  {!a.normal.length && !a.hidden.length && <p className="small muted" style={{ margin: 0 }}>Ningún Pokémon la tiene todavía.</p>}
                </div>
              )}
            </section>
          );
        })}
      </div>
      {more && <div ref={sentinel} style={{ textAlign: "center", marginTop: 18 }}><button className="btn" onClick={() => setLimit(limit + PAGE)}>Cargar más ({results.length - limit} restantes)</button></div>}
      {results.length === 0 && <p className="muted" style={{ textAlign: "center" }}>No hay habilidades con esos filtros.</p>}
    </div>
  );
}
