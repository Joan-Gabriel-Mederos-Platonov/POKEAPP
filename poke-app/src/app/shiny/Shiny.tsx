"use client";
import { useEffect, useMemo, useState } from "react";
import PokemonPicker from "@/components/PokemonPicker";
import { shinyApi } from "@/lib/jugar-api";
import { SHINY_GAMES, SHINY_METHODS, chanceByNow, medianEncounters, methodOf, oddsOf, shinySprite, type Hunt } from "@/lib/shiny";

const fmt = (n: number) => n.toLocaleString("es-ES");
const pct = (x: number) => (x >= 0.995 ? ">99" : x < 0.1 ? x.toFixed(1).replace(".", ",") : Math.round(x * 100).toString()) + " %";
const date = (s: string) => new Date(s).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });

export default function Shiny({ names }: { names: Record<number, string> }) {
  const [hunts, setHunts] = useState<Hunt[] | null>(null);
  const [error, setError] = useState("");
  const [pokemon, setPokemon] = useState<number | null>(null);
  const [game, setGame] = useState(SHINY_GAMES[0]);
  const [method, setMethod] = useState("random");
  const [charm, setCharm] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => shinyApi<{ hunts: Hunt[] }>("list").then((r) => { if (r.ok) setHunts(r.hunts ?? []); else setError(r.error ?? "Error del servidor."); });
  useEffect(() => { load(); }, []);

  const patch = (id: string, p: Partial<Hunt>) => setHunts((h) => h && h.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const add = async (h: Hunt, delta: number) => {
    patch(h.id, { count: Math.max(0, h.count + delta) });
    const r = await shinyApi<{ count: number }>("add", { id: h.id, delta });
    if (!r.ok) { setError(r.error ?? "Error del servidor."); load(); } else if (typeof r.count === "number") patch(h.id, { count: r.count });
  };
  const setCount = async (h: Hunt) => {
    const v = window.prompt("¿Cuántos encuentros llevas?", String(h.count));
    if (v === null) return;
    const n = Math.max(0, Math.floor(Number(v.replace(/\D/g, "")) || 0));
    patch(h.id, { count: n });
    const r = await shinyApi("set", { id: h.id, count: n });
    if (!r.ok) { setError(r.error ?? "Error del servidor."); load(); }
  };
  const found = async (h: Hunt, v: boolean) => {
    if (v && !window.confirm(`¿Has conseguido el ${names[h.pokemon] ?? "Pokémon"} shiny? Pasará a tu histórico.`)) return;
    const r = await shinyApi<{ found_at: string | null }>("found", { id: h.id, found: v });
    if (r.ok) patch(h.id, { found_at: r.found_at ?? null }); else setError(r.error ?? "Error del servidor.");
  };
  const del = async (h: Hunt) => {
    if (!window.confirm("¿Borrar esta cacería? No se puede deshacer.")) return;
    const r = await shinyApi("delete", { id: h.id });
    if (r.ok) setHunts((x) => x && x.filter((y) => y.id !== h.id)); else setError(r.error ?? "Error del servidor.");
  };
  const create = async () => {
    if (!pokemon) return setError("Elige el Pokémon que cazas.");
    setBusy(true); setError("");
    const r = await shinyApi<{ hunt: Hunt }>("create", { pokemon, game, method, charm });
    setBusy(false);
    if (!r.ok || !r.hunt) return setError(r.error ?? "Error del servidor.");
    setHunts((h) => [r.hunt as Hunt, ...(h ?? [])]);
    setPokemon(null);
  };

  const active = (hunts ?? []).filter((h) => !h.found_at);
  const done = (hunts ?? []).filter((h) => h.found_at).sort((a, b) => (b.found_at ?? "").localeCompare(a.found_at ?? ""));
  const stats = useMemo(() => {
    const all = hunts ?? [];
    const total = all.reduce((s, h) => s + h.count, 0);
    const d = all.filter((h) => h.found_at);
    const avg = d.length ? Math.round(d.reduce((s, h) => s + h.count, 0) / d.length) : 0;
    // Suerte: encuentros que necesitaste frente a los esperados (1 = lo normal; menos de 1 = más suerte)
    const ratio = d.length ? d.reduce((s, h) => s + h.count, 0) / d.reduce((s, h) => s + oddsOf(h.method, h.charm), 0) : null;
    const best = d.length ? d.reduce((a, b) => (a.count / oddsOf(a.method, a.charm) <= b.count / oddsOf(b.method, b.charm) ? a : b)) : null;
    const worst = d.length ? d.reduce((a, b) => (a.count / oddsOf(a.method, a.charm) >= b.count / oddsOf(b.method, b.charm) ? a : b)) : null;
    return { total, found: d.length, avg, ratio, best, worst };
  }, [hunts]);

  const m = methodOf(method);
  const nm = (id: number) => names[id] ?? `#${id}`;

  return (
    <div className="grid stack-sm" style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(260px, 1fr)", alignItems: "start" }}>
      <div>
        <section className="panel panel-pad">
          <h2 className="section-title">Nueva cacería</h2>
          <div className="shiny-form">
            <div className="field"><label>Pokémon</label><PokemonPicker value={pokemon} onChange={setPokemon} includeForms={false} /></div>
            <div className="field"><label>Juego</label><select className="input" value={game} onChange={(e) => setGame(e.target.value)}>{SHINY_GAMES.map((g) => <option key={g}>{g}</option>)}</select></div>
            <div className="field"><label>Método</label><select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>{SHINY_METHODS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></div>
            <label className="shiny-charm"><input type="checkbox" checked={charm} onChange={(e) => setCharm(e.target.checked)} /> Tengo el Amuleto Iris</label>
          </div>
          <p className="small muted" style={{ margin: "8px 0" }}>{m.text} Probabilidad usada: <b>1/{fmt(oddsOf(method, charm))}</b>.</p>
          {error && <p className="small" style={{ color: "var(--danger)", margin: "0 0 8px" }}>{error}</p>}
          <button type="button" className="btn btn-gold" onClick={create} disabled={busy}>{busy ? "Creando…" : "Empezar cacería"}</button>
        </section>

        <h2 className="section-title" style={{ marginTop: 18 }}>En marcha {hunts && <span className="muted small" style={{ fontWeight: 500 }}>({active.length})</span>}</h2>
        {!hunts && <p className="muted small">Cargando tus cacerías…</p>}
        {hunts && active.length === 0 && <p className="muted small">No tienes ninguna cacería en marcha. ¡Crea la primera arriba!</p>}
        {active.map((h) => {
          const odds = oddsOf(h.method, h.charm);
          const p = chanceByNow(h.count, odds);
          return (
            <section key={h.id} className="panel panel-pad shiny-card">
              <div className="shiny-head">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shinySprite(h.pokemon)} alt="" width={96} height={96} style={{ imageRendering: "pixelated" }} loading="lazy" />
                <div style={{ minWidth: 0 }}>
                  <b>{nm(h.pokemon)}</b>
                  <div className="small muted">{h.game} · {methodOf(h.method).label}{h.charm ? " · Amuleto Iris" : ""}</div>
                  <div className="small muted">1/{fmt(odds)} · Mediana: {fmt(medianEncounters(odds))} encuentros</div>
                </div>
                <button type="button" className="shiny-count" onClick={() => setCount(h)} title="Toca para escribir el número a mano">{fmt(h.count)}</button>
              </div>
              <div className="shiny-bar" title={`Probabilidad de haberlo conseguido ya: ${pct(p)}`}><i style={{ width: `${Math.min(100, p * 100)}%` }} /></div>
              <div className="small muted" style={{ margin: "4px 0 10px" }}>Con {fmt(h.count)} encuentros había un {pct(p)} de probabilidad de haberlo conseguido.</div>
              <div className="shiny-btns">
                <button type="button" className="btn" onClick={() => add(h, -1)} disabled={h.count === 0}>−1</button>
                <button type="button" className="btn btn-gold" onClick={() => add(h, 1)}>+1</button>
                <button type="button" className="btn btn-gold" onClick={() => add(h, 10)}>+10</button>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn" onClick={() => found(h, true)}>✨ ¡Conseguido!</button>
                <button type="button" className="btn btn-danger" onClick={() => del(h)}>Borrar</button>
              </div>
            </section>
          );
        })}
      </div>

      <aside>
        <section className="panel panel-pad">
          <h2 className="section-title">Estadísticas</h2>
          <ul className="shiny-stats">
            <li><span>Encuentros totales</span><b>{fmt(stats.total)}</b></li>
            <li><span>Shinies conseguidos</span><b>{stats.found}</b></li>
            <li><span>Media por shiny</span><b>{stats.found ? fmt(stats.avg) : "—"}</b></li>
            <li><span>Suerte</span><b>{stats.ratio === null ? "—" : stats.ratio < 0.95 ? `×${stats.ratio.toFixed(2).replace(".", ",")} · con suerte` : stats.ratio > 1.05 ? `×${stats.ratio.toFixed(2).replace(".", ",")} · con mala suerte` : `×${stats.ratio.toFixed(2).replace(".", ",")} · normal`}</b></li>
          </ul>
          <p className="small muted" style={{ marginBottom: 0 }}>La suerte compara los encuentros que has necesitado con los que se esperan por probabilidad. Por debajo de ×1 vas mejor que la media.</p>
          {stats.best && stats.worst && stats.found > 1 && (
            <p className="small" style={{ marginBottom: 0 }}>Mejor: <b>{nm(stats.best.pokemon)}</b> ({fmt(stats.best.count)}). Peor: <b>{nm(stats.worst.pokemon)}</b> ({fmt(stats.worst.count)}).</p>
          )}
        </section>
        <section className="panel panel-pad" style={{ marginTop: 14 }}>
          <h2 className="section-title">Histórico</h2>
          {done.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Aún no has conseguido ningún shiny. ¡Ánimo!</p> : (
            <ul className="shiny-hist">
              {done.map((h) => {
                const r = h.count / oddsOf(h.method, h.charm);
                return (
                  <li key={h.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={shinySprite(h.pokemon)} alt="" width={44} height={44} style={{ imageRendering: "pixelated" }} loading="lazy" />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <b>{nm(h.pokemon)}</b> <span className="muted small">· {fmt(h.count)} · ×{r.toFixed(2).replace(".", ",")}</span>
                      <div className="small muted">{h.game} · {date(h.found_at!)}</div>
                    </div>
                    <button type="button" className="btn btn-sm" onClick={() => found(h, false)} title="Volver a ponerla en marcha">↺</button>
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => del(h)} title="Borrar">✕</button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
