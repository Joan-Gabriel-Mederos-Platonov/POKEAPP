"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import index from "@/data/pokedex-index.json";
import { GENERATIONS, TYPES, TYPE_COLOR, padDex, spriteUrl, artworkUrl, type PokemonIndexEntry, type TypeId } from "@/lib/pokemon";
import TypeBadge from "@/components/TypeBadge";
import DexProgress from "@/components/DexProgress";
import { useDex } from "@/lib/use-dex";

const ALL = index as PokemonIndexEntry[];
const PAGE = 120;
type Sort = "dex" | "name" | "bst";
type Mine = "" | "none" | "seen" | "caught";
const MINE_LABEL: Record<Mine, string> = { "": "Todos", none: "Sin ver", seen: "Solo vistos", caught: "Capturados" };

const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default function PokedexBrowser() {
  const [query, setQuery] = useState("");
  const [gens, setGens] = useState<number[]>([]);
  const [types, setTypes] = useState<TypeId[]>([]);
  const [forms, setForms] = useState(false);
  const [special, setSpecial] = useState<"" | "legendary" | "mythical">("");
  const [sort, setSort] = useState<Sort>("dex");
  const [limit, setLimit] = useState(PAGE);
  const [mine, setMine] = useState<Mine>("");
  const [showProgress, setShowProgress] = useState(false);
  const dex = useDex();

  const results = useMemo(() => {
    const q = normalize(query.trim());
    const list = ALL.filter((p) => {
      if (!forms && p.form) return false;
      if (gens.length && !gens.includes(p.gen)) return false;
      if (types.length && !types.every((t) => p.types.includes(t))) return false;
      if (special && !p[special]) return false;
      if (mine && dex.stateOf(p.dex) !== mine) return false;
      if (q) {
        if (/^\d+$/.test(q)) return String(p.dex).startsWith(q.replace(/^0+/, "")) || p.dex === Number(q);
        return normalize(p.name).includes(q) || p.slug.includes(q);
      }
      return true;
    });
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "es"));
    if (sort === "bst") list.sort((a, b) => b.bst - a.bst);
    return list;
  }, [query, gens, types, forms, special, sort, mine, dex.stateOf]);

  // Carga automática al acercarse al final de la lista
  const sentinel = useRef<HTMLDivElement>(null);
  const more = results.length > limit;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => { if (entries[0].isIntersecting) setLimit((l) => l + PAGE); }, { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, limit]);

  const toggle = <T,>(arr: T[], v: T, max = Infinity) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v].slice(-max));
  const reset = () => { setQuery(""); setGens([]); setTypes([]); setSpecial(""); setMine(""); setLimit(PAGE); };

  return (
    <div>
      <div className="panel panel-pad" style={{ marginBottom: 18 }}>
        <div className="row" style={{ alignItems: "center", marginBottom: 14 }}>
          <input className="input" style={{ flex: 3 }} placeholder="Buscar por nombre o número…" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} />
          <select className="input" style={{ flex: 1 }} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="dex">Orden: número</option>
            <option value="name">Orden: nombre</option>
            <option value="bst">Orden: estadísticas totales</option>
          </select>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {GENERATIONS.map((g) => (
            <button key={g.gen} className={`chip ${gens.includes(g.gen) ? "active" : ""}`} onClick={() => { setGens(toggle(gens, g.gen)); setLimit(PAGE); }} title={g.label}>
              Gen {g.gen} · {g.name}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {TYPES.map((t) => (
            <button key={t.id} onClick={() => { setTypes(toggle(types, t.id, 2)); setLimit(PAGE); }}
              style={{ border: "none", background: "none", padding: 0, cursor: "pointer", opacity: types.length && !types.includes(t.id) ? 0.35 : 1, outline: types.includes(t.id) ? "2px solid var(--yellow)" : "none", outlineOffset: 2, borderRadius: 999 }}>
              <TypeBadge type={t.id} small />
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button className={`chip ${forms ? "active" : ""}`} onClick={() => setForms(!forms)}>Incluir formas y megas</button>
          <button className={`chip ${special === "legendary" ? "active" : ""}`} onClick={() => setSpecial(special === "legendary" ? "" : "legendary")}>Legendarios</button>
          <button className={`chip ${special === "mythical" ? "active" : ""}`} onClick={() => setSpecial(special === "mythical" ? "" : "mythical")}>Singulares</button>
          <span className="muted small" style={{ marginLeft: "auto" }}>{results.length} resultados</span>
          <button className="btn-link small" onClick={reset}>Limpiar filtros</button>
        </div>
        <div className="dex-mine">
          <span className="small muted">Mi Pokédex:</span>
          {(Object.keys(MINE_LABEL) as Mine[]).map((m) => (
            <button key={m || "all"} className={`chip ${mine === m ? "active" : ""}`} onClick={() => { setMine(m); setLimit(PAGE); }}>{MINE_LABEL[m]}</button>
          ))}
          <button className={`chip ${showProgress ? "active" : ""}`} onClick={() => setShowProgress(!showProgress)} style={{ marginLeft: "auto" }}>📊 Mi progreso ({dex.caught.size}/1025)</button>
        </div>
        {results.some((p) => !p.form) && (
          <div className="dex-mine">
            <span className="small muted">Los {results.filter((p) => !p.form).length} de esta lista:</span>
            <button className="btn btn-sm" disabled={!dex.ready} onClick={() => dex.apply(results.filter((p) => !p.form).map((p) => p.dex), "seen")}>Marcar vistos</button>
            <button className="btn btn-sm" disabled={!dex.ready} onClick={() => { if (confirm(`¿Marcar como capturados los ${results.filter((p) => !p.form).length} Pokémon de esta lista?`)) dex.apply(results.filter((p) => !p.form).map((p) => p.dex), "caught"); }}>Marcar capturados</button>
            <button className="btn btn-sm" disabled={!dex.ready} onClick={() => { if (confirm("¿Quitar la marca a los Pokémon de esta lista?")) dex.apply(results.filter((p) => !p.form).map((p) => p.dex), "none"); }}>Quitar marca</button>
          </div>
        )}
        {dex.error && <p className="error small" style={{ margin: "8px 0 0" }}>{dex.error}</p>}
      </div>
      {showProgress && <DexProgress seen={dex.seen} caught={dex.caught} />}

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(148px, 1fr))" }}>
        {results.slice(0, limit).map((p) => (
          <Link key={p.id} href={`/pokedex/${p.id}`} className={`card poke-card ${dex.stateOf(p.dex) === "none" ? "" : `mine-${dex.stateOf(p.dex)}`}`}
            style={{ "--t1": TYPE_COLOR[p.types[0]], "--t2": TYPE_COLOR[p.types[1] ?? p.types[0]] } as React.CSSProperties}>
            <div className="dex">{padDex(p.dex)}</div>
            <button type="button" className={`dex-toggle ${dex.stateOf(p.dex)}`} disabled={!dex.ready}
              title={dex.stateOf(p.dex) === "caught" ? "Capturado (pulsa para quitar)" : dex.stateOf(p.dex) === "seen" ? "Visto (pulsa para marcar capturado)" : "Sin ver (pulsa para marcar visto)"}
              aria-label={`Estado de ${p.name} en tu Pokédex`}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); dex.cycle(p.dex); }}>
              {dex.stateOf(p.dex) === "caught" ? "⚪" : dex.stateOf(p.dex) === "seen" ? "👁" : "·"}
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={spriteUrl(p.id)} alt="" width={96} height={96} loading="lazy" style={{ imageRendering: "pixelated" }}
              onError={(e) => { const img = e.currentTarget; if (!img.dataset.fallback) { img.dataset.fallback = "1"; img.src = artworkUrl(p.id); img.style.imageRendering = "auto"; } }} />
            <div className="name">{p.name}</div>
            <div style={{ display: "flex", gap: 4, justifyContent: "center", marginTop: 6, flexWrap: "wrap" }}>
              {p.types.map((t) => <TypeBadge key={t} type={t} small />)}
            </div>
          </Link>
        ))}
      </div>
      {more && (
        <div ref={sentinel} style={{ textAlign: "center", marginTop: 22 }}>
          <button className="btn" onClick={() => setLimit(limit + PAGE)}>Cargar más ({results.length - limit} restantes)</button>
        </div>
      )}
      {results.length === 0 && <p className="muted" style={{ textAlign: "center" }}>No hay Pokémon con esos filtros.</p>}
    </div>
  );
}
