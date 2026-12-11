"use client";
// Poke KBT · src/app/movimientos/MovesBrowser.tsx — lista de movimientos con buscador, filtros y orden.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import data from "@/data/moves.json";
import { GENERATIONS, TYPES, type TypeId } from "@/lib/pokemon";
import { dash, type Move, type MoveCat } from "@/lib/moves";
import TypeBadge from "@/components/TypeBadge";
import CatBadge from "@/components/CatBadge";

const ALL = data as Move[];
const PAGE = 80;
type Sort = "name" | "power" | "acc" | "pp" | "prio";
const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default function MovesBrowser() {
  const [q, setQ] = useState("");
  const [type, setType] = useState<TypeId | "">("");
  const [cat, setCat] = useState<MoveCat | "">("");
  const [gen, setGen] = useState(0);
  const [sort, setSort] = useState<Sort>("name");
  const [limit, setLimit] = useState(PAGE);

  const results = useMemo(() => {
    const n = normalize(q.trim());
    const list = ALL.filter((m) =>
      (!type || m.type === type) && (!cat || m.cat === cat) && (!gen || m.gen === gen) &&
      (!n || normalize(m.name).includes(n) || m.slug.includes(n) || normalize(m.nameEn).includes(n)));
    const by = (k: "power" | "acc" | "pp" | "prio") => (a: Move, b: Move) => (b[k] ?? -1) - (a[k] ?? -1) || a.name.localeCompare(b.name, "es");
    list.sort(sort === "name" ? (a, b) => a.name.localeCompare(b.name, "es") : by(sort));
    return list;
  }, [q, type, cat, gen, sort]);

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
          <input className="input" style={{ flex: 3 }} placeholder="Buscar movimiento (también en inglés)…" value={q} onChange={(e) => reset(() => setQ(e.target.value))} />
          <select className="input" style={{ flex: 1 }} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="name">Orden: nombre</option>
            <option value="power">Orden: potencia</option>
            <option value="acc">Orden: precisión</option>
            <option value="pp">Orden: PP</option>
            <option value="prio">Orden: prioridad</option>
          </select>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {TYPES.map((t) => (
            <button key={t.id} onClick={() => reset(() => setType(type === t.id ? "" : t.id))} className="type-filter"
              style={{ opacity: type && type !== t.id ? 0.35 : 1, outline: type === t.id ? "2px solid var(--yellow)" : "none" }}>
              <TypeBadge type={t.id} small />
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {(["fisico", "especial", "estado"] as MoveCat[]).map((c) => (
            <button key={c} className={`chip ${cat === c ? "active" : ""}`} onClick={() => reset(() => setCat(cat === c ? "" : c))}>{c === "fisico" ? "Físico" : c === "especial" ? "Especial" : "Estado"}</button>
          ))}
          <select className="input" style={{ width: "auto", padding: "6px 12px", borderRadius: 999 }} value={gen} onChange={(e) => reset(() => setGen(Number(e.target.value)))}>
            <option value={0}>Todas las generaciones</option>
            {GENERATIONS.map((g) => <option key={g.gen} value={g.gen}>Gen {g.gen} · {g.name}</option>)}
          </select>
          <span className="muted small" style={{ marginLeft: "auto" }}>{results.length} movimientos</span>
          <button className="btn-link small" onClick={() => reset(() => { setQ(""); setType(""); setCat(""); setGen(0); })}>Limpiar filtros</button>
        </div>
      </div>

      <div className="panel" style={{ overflowX: "auto" }}>
        <table className="data moves-table">
          <thead>
            <tr><th>Movimiento</th><th>Tipo</th><th>Cat.</th><th className="num">Pot.</th><th className="num">Prec.</th><th className="num">PP</th><th className="hide-sm">Efecto</th></tr>
          </thead>
          <tbody>
            {results.slice(0, limit).map((m) => (
              <tr key={m.id}>
                <td><Link href={`/movimientos/${m.id}`} className="move-link">{m.name}</Link>{m.prio !== 0 && <span className="prio">{m.prio > 0 ? `+${m.prio}` : m.prio}</span>}</td>
                <td><TypeBadge type={m.type} small /></td>
                <td><CatBadge cat={m.cat} /></td>
                <td className="num mono">{dash(m.power)}</td>
                <td className="num mono">{m.acc === null ? "—" : `${m.acc}%`}</td>
                <td className="num mono">{dash(m.pp)}</td>
                <td className="hide-sm muted small">{m.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {more && <div ref={sentinel} style={{ textAlign: "center", marginTop: 18 }}><button className="btn" onClick={() => setLimit(limit + PAGE)}>Cargar más ({results.length - limit} restantes)</button></div>}
      {results.length === 0 && <p className="muted" style={{ textAlign: "center" }}>No hay movimientos con esos filtros.</p>}
    </div>
  );
}
