"use client";
// Poke KBT · src/app/intercambios/Trades.tsx — lista «busco / ofrezco» entre miembros.
import { useEffect, useMemo, useState } from "react";
import PokemonPicker, { pokemonName } from "@/components/PokemonPicker";
import { spriteUrl } from "@/lib/pokemon";
import { SHINY_GAMES } from "@/lib/shiny";
import { TRADE_KINDS, TRADE_LIMITS, type TradeKind, type TradeRow } from "@/lib/trades";
import type { ApiResult } from "@/lib/client-api";

async function api(action: string, data: Record<string, unknown> = {}): Promise<ApiResult & { trades?: TradeRow[] }> {
  try {
    const res = await fetch("/api/intercambios", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return await res.json();
  } catch { return { ok: false, error: "No hay conexión. Inténtalo de nuevo." }; }
}

export default function Trades() {
  const [trades, setTrades] = useState<TradeRow[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [kindF, setKindF] = useState<"" | TradeKind>("");
  const [gameF, setGameF] = useState("");
  const [pokeF, setPokeF] = useState<number | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  const [kind, setKind] = useState<TradeKind>("busco");
  const [pokemon, setPokemon] = useState<number | null>(null);
  const [game, setGame] = useState("");
  const [shiny, setShiny] = useState(false);
  const [note, setNote] = useState("");

  const load = () => api("list").then((r) => { if (r.ok) setTrades(r.trades ?? []); else setError(r.error ?? "Error del servidor."); });
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => (trades ?? []).filter((t) =>
    (showClosed || t.status === "open") && (!kindF || t.kind === kindF) && (!gameF || t.game === gameF) && (!pokeF || t.pokemon === pokeF)), [trades, kindF, gameF, pokeF, showClosed]);

  const run = async (fn: () => Promise<ApiResult>, after?: () => void) => {
    setBusy(true); setError("");
    const r = await fn();
    setBusy(false);
    if (!r.ok) return setError(r.error ?? "Error del servidor.");
    after?.();
    load();
  };

  if (error && !trades) return <section className="panel panel-pad"><p style={{ margin: 0 }}>{error}</p></section>;

  return (
    <div className="grid stack-sm" style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(260px, 1fr)", alignItems: "start" }}>
      <div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
          <button type="button" className={`chip ${kindF === "" ? "active" : ""}`} onClick={() => setKindF("")}>Todos</button>
          {TRADE_KINDS.map((k) => <button key={k.id} type="button" className={`chip ${kindF === k.id ? "active" : ""}`} onClick={() => setKindF(kindF === k.id ? "" : k.id)}>{k.label}</button>)}
          <select className="input" style={{ width: "auto" }} value={gameF} onChange={(e) => setGameF(e.target.value)} aria-label="Filtrar por juego">
            <option value="">Todos los juegos</option>
            {SHINY_GAMES.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <button type="button" className={`chip ${showClosed ? "active" : ""}`} onClick={() => setShowClosed(!showClosed)}>Ver cerrados</button>
        </div>
        <div style={{ marginBottom: 12 }}>
          <PokemonPicker value={pokeF} onChange={setPokeF} placeholder="Filtrar por Pokémon…" />
        </div>
        {error && <p className="small" role="status" style={{ color: "var(--danger)" }}>{error}</p>}
        {!trades && <p className="muted small">Cargando intercambios…</p>}
        {trades && !shown.length && <section className="panel panel-pad"><p className="muted" style={{ margin: 0 }}>{trades.length ? "Ningún anuncio con esos filtros." : "Todavía no hay anuncios. ¡Publica el primero!"}</p></section>}
        {shown.map((t) => (
          <section key={t.id} className="panel panel-pad" style={{ marginBottom: 12, opacity: t.status === "closed" ? 0.6 : 1 }}>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={spriteUrl(t.pokemon)} alt="" width={56} height={56} loading="lazy" className="px" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
                  <span className={`pill ${t.kind === "busco" ? "teal" : ""}`}>{t.kind === "busco" ? "Busco" : "Ofrezco"}</span>
                  <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{pokemonName(t.pokemon)}{t.shiny ? " ✨" : ""}</h2>
                  {t.status === "closed" && <span className="small muted">· cerrado</span>}
                </div>
                <div className="small muted">{t.game || "Cualquier juego"} · por {t.author}</div>
              </div>
            </div>
            {t.note && <p className="small" style={{ margin: "8px 0 0" }}>{t.note}</p>}
            {t.canDelete && (
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button type="button" className="btn" disabled={busy} onClick={() => run(() => api(t.status === "open" ? "close" : "reopen", { id: t.id }))}>{t.status === "open" ? "Marcar como cerrado" : "Reabrir"}</button>
                <button type="button" className="btn btn-danger" disabled={busy} onClick={() => run(() => api("delete", { id: t.id }))}>Borrar</button>
              </div>
            )}
          </section>
        ))}
      </div>
      <aside className="panel panel-pad">
        <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem" }}>Publicar un anuncio</h2>
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          {TRADE_KINDS.map((k) => <button key={k.id} type="button" className={`chip ${kind === k.id ? "active" : ""}`} onClick={() => setKind(k.id)}>{k.label}</button>)}
        </div>
        <div className="field"><label>Pokémon</label><PokemonPicker value={pokemon} onChange={setPokemon} /></div>
        <div className="field"><label htmlFor="tr-game">Juego</label>
          <select id="tr-game" className="input" value={game} onChange={(e) => setGame(e.target.value)}>
            <option value="">Cualquiera</option>
            {SHINY_GAMES.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <label className="small" style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}><input type="checkbox" checked={shiny} onChange={(e) => setShiny(e.target.checked)} /> Shiny ✨</label>
        <div className="field"><label htmlFor="tr-note">Nota (opcional)</label>
          <textarea id="tr-note" className="input" rows={3} maxLength={TRADE_LIMITS.note} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nivel, naturaleza, qué quieres a cambio…" />
        </div>
        <button type="button" className="btn btn-gold btn-block" disabled={!pokemon || busy} onClick={() => run(() => api("create", { kind, pokemon, game, shiny, note }), () => { setPokemon(null); setNote(""); setShiny(false); })}>Publicar</button>
        <p className="small muted" style={{ marginBottom: 0 }}>Máximo {TRADE_LIMITS.open} anuncios abiertos por miembro.</p>
      </aside>
    </div>
  );
}
