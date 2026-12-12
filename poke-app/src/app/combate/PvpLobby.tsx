"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { battlesApi, teamsApi } from "@/lib/client-api";
import { PVP_FORMATS, pvpFormatName, type BattleSummary, type LiveBattle } from "@/lib/pvp";
import { importTeam, teamProblems, type SavedTeam } from "@/lib/teams";
import { pokemonName } from "@/components/PokemonPicker";
import GenPicker from "@/components/GenPicker";
import { joinFormat } from "@/lib/gens";
import TeamCards from "@/components/TeamCards";

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "ahora" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
};

function TeamSelect({ teams, value, onChange }: { teams: SavedTeam[]; value: string; onChange: (v: string) => void }) {
  if (!teams.length) return <span className="small muted">No tienes equipos. <Link href="/equipos" className="move-link">Crea uno</Link>.</span>;
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Equipo">
      <option value="">Elige tu equipo…</option>
      {teams.map((t) => {
        const bad = teamProblems(importTeam(t.data).sets, (s) => s.nickname || pokemonName(s.species));
        return <option key={t.id} value={t.id} disabled={bad.length > 0}>{t.name}{bad.length ? ` (no está listo: ${bad[0]})` : ""}</option>;
      })}
    </select>
  );
}

export default function PvpLobby() {
  const router = useRouter();
  const [data, setData] = useState<{ open: BattleSummary[]; mine: BattleSummary[]; live: LiveBattle[]; me: string } | null>(null);
  const [teams, setTeams] = useState<SavedTeam[]>([]);
  const [format, setFormat] = useState("gen9randombattle");
  const [gen, setGen] = useState(0);
  const [team, setTeam] = useState("");
  const [joinTeam, setJoinTeam] = useState<Record<string, string>>({});
  const [code, setCode] = useState("");
  const [codeTeam, setCodeTeam] = useState("");
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const waiting = useRef<Set<string>>(new Set());

  const load = useCallback(async () => {
    const r = await battlesApi<{ open: BattleSummary[]; mine: BattleSummary[]; live: LiveBattle[]; me: string }>("list");
    if (!r.ok) { setMsg({ text: r.error ?? "Error del servidor.", bad: true }); return; }
    const d = { open: r.open ?? [], mine: r.mine ?? [], live: r.live ?? [], me: r.me ?? "" };
    // Si alguien acepta uno de mis retos, entro directamente
    const accepted = d.mine.find((b) => b.status === "active" && waiting.current.has(b.id));
    waiting.current = new Set(d.open.filter((b) => b.p1.id === d.me).map((b) => b.id));
    setData(d);
    if (accepted) router.push(`/combate/${accepted.id}`);
  }, [router]);

  useEffect(() => {
    load();
    teamsApi<{ teams: SavedTeam[] }>("list").then((r) => { if (r.ok) setTeams((r.teams ?? []).filter((t) => importTeam(t.data).sets.length)); });
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 5000);
    return () => clearInterval(t);
  }, [load]);

  const needsTeam = (f: string) => PVP_FORMATS.find((x) => x.id === f)?.team ?? false;
  const create = async () => {
    setBusy(true);
    const r = await battlesApi<{ id: string; code: string }>("create", { format: joinFormat(format, gen), team_id: team });
    setBusy(false);
    if (!r.ok) return setMsg({ text: r.error ?? "Error del servidor.", bad: true });
    setMsg({ text: `Reto creado. Código: ${r.code}. Pásaselo a quien quieras o espera a que alguien lo acepte.` });
    load();
  };
  const join = async (args: Record<string, unknown>) => {
    setBusy(true);
    const r = await battlesApi<{ id: string }>("join", args);
    setBusy(false);
    if (!r.ok) return setMsg({ text: r.error ?? "Error del servidor.", bad: true });
    router.push(`/combate/${r.id}`);
  };
  const cancel = async (id: string) => { const r = await battlesApi("cancel", { id }); if (!r.ok) setMsg({ text: r.error ?? "Error del servidor.", bad: true }); load(); };

  const myOpen = data?.open.filter((b) => b.p1.id === data.me) ?? [];
  const others = data?.open.filter((b) => b.p1.id !== data.me) ?? [];
  const active = data?.mine.filter((b) => b.status === "active") ?? [];
  const finished = data?.mine.filter((b) => b.status === "finished") ?? [];
  const live = data?.live.filter((b) => !b.mine) ?? [];

  return (
    <div className="pvp">
      {msg && <p className="small" style={{ color: msg.bad ? "var(--danger)" : "var(--ok)" }}>{msg.text}</p>}
      {active.length > 0 && (
        <section className="panel panel-pad" style={{ marginBottom: 14 }}>
          <h2 className="section-title">Tus combates en curso</h2>
          <div className="pvp-list">
            {active.map((b) => (
              <Link key={b.id} href={`/combate/${b.id}`} className="card pvp-row">
                <span><b>{b.p1.name}</b> contra <b>{b.p2?.name}</b></span>
                <span className="small muted">{pvpFormatName(b.format)} · turno {b.turn} · {ago(b.updated_at)}</span>
                <span className="btn btn-gold">Continuar</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="cards cards-2">
        <section className="panel panel-pad">
          <h2 className="section-title">Crear un reto</h2>
          <div className="pvp-field"><span className="label">Formato</span>
            <div className="opt-grid">
              {PVP_FORMATS.map((f) => (
                <button key={f.id} type="button" className={`card opt opt-sm ${format === f.id ? "on" : ""}`} onClick={() => setFormat(f.id)}>
                  <b>{pvpFormatName(f.id)}</b>
                  <span className="small muted">{f.team ? "Con tu equipo" : "Equipos al azar"}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="pvp-field"><span className="label">Generación de los Pokémon</span><GenPicker value={gen} onChange={setGen} /></div>
          {needsTeam(format) && <div className="pvp-field"><span className="label">Tu equipo</span><TeamCards teams={teams} value={team} onChange={setTeam} gen={gen} /></div>}
          <button type="button" className="btn btn-gold" onClick={create} disabled={busy || (needsTeam(format) && !team)}>Crear reto</button>
          {myOpen.length > 0 && (
            <>
              <h3 className="mini-title" style={{ marginTop: 18 }}>Tus retos esperando rival</h3>
              {myOpen.map((b) => (
                <div key={b.id} className="pvp-mine">
                  <span><span className="mono pvp-code">{b.code}</span> <span className="small muted">{pvpFormatName(b.format)} · {ago(b.created_at)}</span></span>
                  <button type="button" className="btn btn-danger" onClick={() => cancel(b.id)}>Cancelar</button>
                </div>
              ))}
              <p className="small muted" style={{ marginBottom: 0 }}>Cuando alguien lo acepte, entrarás al combate automáticamente si tienes esta página abierta.</p>
            </>
          )}
        </section>

        <section className="panel panel-pad">
          <h2 className="section-title">Unirse con un código</h2>
          <label className="pvp-field"><span className="label">Código del reto</span>
            <input className="input mono" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" />
          </label>
          <label className="pvp-field"><span className="label">Tu equipo (si el formato lo pide)</span><TeamSelect teams={teams} value={codeTeam} onChange={setCodeTeam} /></label>
          <button type="button" className="btn btn-gold" onClick={() => join({ code, team_id: codeTeam })} disabled={busy || code.length !== 6}>Unirse</button>
        </section>
      </div>

      <section className="panel panel-pad" style={{ marginTop: 14 }}>
        <h2 className="section-title">Retos abiertos</h2>
        {data === null ? <p className="small muted">Cargando…</p> : others.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Ahora mismo nadie está buscando rival. ¡Crea un reto y avisa en el Discord!</p> : (
          <div className="pvp-list">
            {others.map((b) => (
              <div key={b.id} className="card pvp-row">
                <span><b>{b.p1.name}</b> busca rival</span>
                <span className="small muted">{pvpFormatName(b.format)} · {ago(b.created_at)}</span>
                <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  {needsTeam(b.format) && <TeamSelect teams={teams} value={joinTeam[b.id] ?? ""} onChange={(v) => setJoinTeam((j) => ({ ...j, [b.id]: v }))} />}
                  <button type="button" className="btn btn-gold" disabled={busy || (needsTeam(b.format) && !joinTeam[b.id])} onClick={() => join({ id: b.id, team_id: joinTeam[b.id] })}>Aceptar</button>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel panel-pad" style={{ marginTop: 14 }}>
        <h2 className="section-title">Combates en directo</h2>
        {data === null ? <p className="small muted">Cargando…</p> : live.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Ahora mismo no hay combates en curso. Cuando alguien juegue, podrás verlo desde aquí.</p> : (
          <div className="pvp-list">
            {live.map((b) => (
              <Link key={b.id} href={`/combate/ver/${b.id}`} className="card pvp-row">
                <span><b>{b.p1.name}</b> contra <b>{b.p2.name}</b></span>
                <span className="small muted">{pvpFormatName(b.format)} · turno {b.turn} · {ago(b.updated_at)}</span>
                <span className="btn">👁 Ver</span>
              </Link>
            ))}
          </div>
        )}
        <p className="small muted" style={{ marginBottom: 0 }}>Solo se ve el combate, sin las elecciones pendientes de cada jugador.</p>
      </section>

      {finished.length > 0 && (
        <section className="panel panel-pad" style={{ marginTop: 14 }}>
          <h2 className="section-title">Tus últimos combates</h2>
          <div className="pvp-list">
            {finished.map((b) => {
              const won = b.winner_id === data?.me;
              return (
                <Link key={b.id} href={`/combate/${b.id}`} className="card pvp-row">
                  <span><b>{b.p1.name}</b> contra <b>{b.p2?.name}</b></span>
                  <span className="small muted">{pvpFormatName(b.format)} · {b.turn} {b.turn === 1 ? "turno" : "turnos"} · {ago(b.updated_at)}</span>
                  <span className={`pill ${won ? "teal" : ""}`}>{!b.winner_id ? "Empate" : won ? "Victoria" : "Derrota"}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
