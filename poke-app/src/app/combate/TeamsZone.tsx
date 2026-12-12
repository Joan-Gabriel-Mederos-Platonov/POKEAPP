"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { teamsApi } from "@/lib/client-api";
import { exportTeam, formatName, importTeam, type SavedTeam } from "@/lib/teams";
import { TeamSprites, problemsOf } from "@/components/TeamCards";

/** Zona «Mis equipos»: lista, validación, importar/exportar y acceso rápido al teambuilder. */
export default function TeamsZone({ onFight }: { onFight: (teamId: string) => void }) {
  const [teams, setTeams] = useState<SavedTeam[] | null>(null);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [importing, setImporting] = useState(false);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => teamsApi<{ teams: SavedTeam[] }>("list").then((r) => {
    if (r.ok) setTeams(r.teams ?? []); else { setTeams([]); setMsg({ text: r.error ?? "Error del servidor.", bad: true }); }
  });
  useEffect(() => { load(); }, []);

  const copy = async (t: SavedTeam) => {
    try { await navigator.clipboard.writeText(exportTeam(importTeam(t.data).sets)); setMsg({ text: `«${t.name}» copiado en formato Showdown.` }); }
    catch { setMsg({ text: "No se ha podido copiar. Abre el equipo en el teambuilder y usa Exportar.", bad: true }); }
  };
  const doImport = async () => {
    const { sets, warnings } = importTeam(text);
    if (!sets.length) return setMsg({ text: "No he encontrado ningún Pokémon en ese texto.", bad: true });
    setBusy(true);
    const r = await teamsApi("save", { name: name.trim() || "Equipo importado", format: "gen9customgame", data: exportTeam(sets) });
    setBusy(false);
    if (!r.ok) return setMsg({ text: r.error ?? "Error del servidor.", bad: true });
    setMsg({ text: warnings.length ? `Importado con avisos: ${warnings.join(" ")}` : "Equipo importado y guardado.", bad: warnings.length > 0 });
    setImporting(false); setText(""); setName(""); load();
  };

  return (
    <div>
      <section className="panel panel-pad">
        <div className="zone-head">
          <h2 className="section-title" style={{ margin: 0 }}>Mis equipos</h2>
          <div className="chips">
            <Link href="/equipos" className="btn btn-gold">+ Crear equipo</Link>
            <button type="button" className="btn" onClick={() => setImporting((v) => !v)}>Importar de Showdown</button>
          </div>
        </div>
        {msg && <p className="small" style={{ color: msg.bad ? "var(--danger)" : "var(--ok)", marginBottom: 0 }}>{msg.text}</p>}
        {importing && (
          <div className="import-box">
            <input className="input" placeholder="Nombre del equipo" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            <textarea className="input mono" rows={8} placeholder="Pega aquí el equipo en formato de texto de Showdown…" value={text} onChange={(e) => setText(e.target.value)} />
            <div className="chips"><button type="button" className="btn btn-gold" onClick={doImport} disabled={busy || !text.trim()}>Guardar equipo</button><button type="button" className="btn" onClick={() => setImporting(false)}>Cancelar</button></div>
          </div>
        )}
      </section>

      <div className="cards" style={{ marginTop: 14 }}>
        {teams === null && <p className="small muted">Cargando tus equipos…</p>}
        {teams?.length === 0 && <p className="small muted">Aún no tienes equipos. Crea uno o importa uno de Showdown.</p>}
        {teams?.map((t) => {
          const bad = problemsOf(t);
          return (
            <article key={t.id} className="card team-card">
              <div><b>{t.name}</b> <span className="small muted">· {formatName(t.format)}</span></div>
              <TeamSprites data={t.data} size={48} />
              <span className={`pill ${bad.length ? "bad" : "teal"}`} title={bad.join(" ")}>{bad.length ? `✗ ${bad[0]}` : "✓ Equipo legal para combatir"}</span>
              {bad.length > 1 && <span className="small muted">+{bad.length - 1} {bad.length === 2 ? "problema más" : "problemas más"}</span>}
              <div className="chips" style={{ marginTop: "auto" }}>
                <button type="button" className="btn btn-gold" disabled={bad.length > 0} onClick={() => onFight(t.id)}>Combatir</button>
                <Link href={`/equipos?id=${t.id}`} className="btn">Editar</Link>
                <button type="button" className="btn" onClick={() => copy(t)}>Exportar</button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
