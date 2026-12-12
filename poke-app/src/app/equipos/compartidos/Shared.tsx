"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { sharedApi, teamsApi } from "@/lib/client-api";
import { FORMATS, formatName, type SavedTeam } from "@/lib/teams";
import { TeamSprites } from "@/components/TeamCards";

type Shared = { id: string; name: string; format: string; data: string; note: string; created_at: string; author: string; mine: boolean; votes: number; voted: boolean };

export default function Shared() {
  const [teams, setTeams] = useState<Shared[] | null>(null);
  const [mine, setMine] = useState<SavedTeam[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [sort, setSort] = useState<"votes" | "new">("votes");
  const [format, setFormat] = useState("");
  const [pub, setPub] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => sharedApi<{ teams: Shared[] }>("list").then((r) => { if (r.ok) setTeams(r.teams ?? []); else setError(r.error ?? "Error del servidor."); });
  useEffect(() => { load(); teamsApi<{ teams: SavedTeam[] }>("list").then((r) => { if (r.ok) setMine(r.teams ?? []); }); }, []);

  const shown = useMemo(() => {
    const l = (teams ?? []).filter((t) => !format || t.format === format);
    return l.sort((a, b) => (sort === "votes" ? b.votes - a.votes : 0) || b.created_at.localeCompare(a.created_at));
  }, [teams, sort, format]);

  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>, done?: string) => {
    setBusy(true); setMsg(""); setError("");
    const r = await fn();
    setBusy(false);
    if (!r.ok) return setError(r.error ?? "Error del servidor.");
    if (done) setMsg(done);
    load();
  };

  if (error && !teams) return <section className="panel panel-pad"><p style={{ margin: 0 }}>{error}</p></section>;

  return (
    <div className="grid stack-sm" style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(260px, 1fr)", alignItems: "start" }}>
      <div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
          <button type="button" className={`chip ${sort === "votes" ? "active" : ""}`} onClick={() => setSort("votes")}>Más votados</button>
          <button type="button" className={`chip ${sort === "new" ? "active" : ""}`} onClick={() => setSort("new")}>Más recientes</button>
          <select className="input" style={{ width: "auto" }} value={format} onChange={(e) => setFormat(e.target.value)} aria-label="Filtrar por formato">
            <option value="">Todos los formatos</option>
            {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </div>
        {(error || msg) && <p className="small" role="status" style={{ color: error ? "var(--danger)" : undefined }}>{error || msg}</p>}
        {!teams && <p className="muted small">Cargando equipos…</p>}
        {teams && !shown.length && <section className="panel panel-pad"><p className="muted" style={{ margin: 0 }}>{teams.length ? "Ningún equipo con ese formato." : "Todavía nadie ha publicado un equipo. ¡Sé el primero!"}</p></section>}
        {shown.map((t) => (
          <section key={t.id} className="panel panel-pad" style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
              <h2 style={{ margin: 0, fontSize: "1.1rem" }}>{t.name}</h2>
              <span className="small muted">{formatName(t.format)} · por {t.author}</span>
            </div>
            <TeamSprites data={t.data} size={48} />
            {t.note && <p className="small" style={{ margin: "8px 0 0" }}>{t.note}</p>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10, alignItems: "center" }}>
              <button type="button" className={`btn ${t.voted ? "btn-gold" : ""}`} disabled={busy} aria-pressed={t.voted} onClick={() => run(() => sharedApi("vote", { id: t.id, on: !t.voted }))}>{t.voted ? "★" : "☆"} {t.votes} {t.votes === 1 ? "voto" : "votos"}</button>
              <button type="button" className="btn" disabled={busy} onClick={() => run(() => sharedApi("copy", { id: t.id }), "Copiado a tus equipos del teambuilder.")}>Copiar a mis equipos</button>
              {t.mine && <button type="button" className="btn btn-danger" disabled={busy} onClick={() => run(() => sharedApi("unpublish", { id: t.id }), "Equipo retirado.")}>Retirar</button>}
            </div>
            <details style={{ marginTop: 8 }}><summary className="small muted" style={{ cursor: "pointer" }}>Ver en texto de Showdown</summary><pre className="small" style={{ whiteSpace: "pre-wrap", margin: "8px 0 0" }}>{t.data}</pre></details>
          </section>
        ))}
      </div>
      <aside className="panel panel-pad">
        <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem" }}>Publicar un equipo mío</h2>
        {!mine.length ? <p className="small muted">Aún no tienes equipos guardados. <Link href="/equipos" className="move-link">Crea uno en el teambuilder</Link>.</p> : (
          <>
            <div className="field"><label htmlFor="pub-team">Equipo</label>
              <select id="pub-team" className="input" value={pub} onChange={(e) => setPub(e.target.value)}>
                <option value="">Elige un equipo…</option>
                {mine.map((t) => <option key={t.id} value={t.id}>{t.name} · {formatName(t.format)}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="pub-note">Nota (opcional)</label>
              <textarea id="pub-note" className="input" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Estrategia, rol de cada Pokémon…" />
            </div>
            <button type="button" className="btn btn-gold btn-block" disabled={!pub || busy} onClick={() => run(() => sharedApi("publish", { teamId: pub, note }), "Equipo publicado.")}>Publicar</button>
            <p className="small muted" style={{ marginBottom: 0 }}>Se publica una copia. Si lo vuelves a publicar se actualiza y conserva los votos.</p>
          </>
        )}
      </aside>
    </div>
  );
}
