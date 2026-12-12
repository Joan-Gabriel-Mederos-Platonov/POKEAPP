"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { battlesApi, teamsApi, tournamentsApi } from "@/lib/client-api";
import { pvpFormatName, PVP_FORMATS } from "@/lib/pvp";
import { importTeam, teamProblems, type SavedTeam } from "@/lib/teams";
import { pokemonName } from "@/components/PokemonPicker";
import { roundName } from "@/lib/tournaments-shared";

type P = { id: string; name: string } | null;
type Match = { id: string; round: number; slot: number; p1: P; p2: P; winner: string | null; status: "pending" | "ready" | "done"; bye: boolean; battle: { id: string; status: string; creator: string | null } | null };
type State = {
  me: string;
  tournament: { id: string; name: string; format: string; status: string; rounds: number; max_players: number; mine: boolean; winner: P; min_players: number };
  players: P[]; matches: Match[];
};

export default function TorneoView({ id }: { id: string }) {
  const router = useRouter();
  const [s, setS] = useState<State | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [teams, setTeams] = useState<SavedTeam[]>([]);
  const [team, setTeam] = useState("");

  const load = useCallback(async () => {
    const r = await tournamentsApi<State>("state", { id });
    if (r.ok) setS(r as unknown as State); else setError(r.error ?? "Error del servidor.");
  }, [id]);
  useEffect(() => {
    load();
    teamsApi<{ teams: SavedTeam[] }>("list").then((r) => { if (r.ok) setTeams((r.teams ?? []).filter((t) => importTeam(t.data).sets.length)); });
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 5000);
    return () => clearInterval(t);
  }, [load]);

  if (error && !s) return <section className="panel panel-pad"><p style={{ margin: 0 }}>{error}</p></section>;
  if (!s) return <p className="muted small">Cargando el torneo…</p>;
  const t = s.tournament;
  const joined = s.players.some((p) => p?.id === s.me);
  const needsTeam = PVP_FORMATS.find((f) => f.id === t.format)?.team ?? false;
  const act = async (action: string) => {
    setBusy(true);
    const r = await tournamentsApi(action, { id });
    setBusy(false);
    setMsg(r.ok ? null : { text: r.error ?? "Error del servidor.", bad: true });
    if (action === "cancel" && r.ok) return router.push("/torneos");
    load();
  };
  const play = async (m: Match) => {
    setBusy(true);
    const r = m.battle ? await battlesApi<{ id: string }>("join", { id: m.battle.id, team_id: team }) : await battlesApi<{ id: string }>("create", { match_id: m.id, team_id: team });
    setBusy(false);
    if (!r.ok) return setMsg({ text: r.error ?? "Error del servidor.", bad: true });
    if (m.battle) router.push(`/combate/${m.battle.id}`); else { setMsg({ text: "Combate creado. Tu rival lo verá aquí y podrá aceptarlo." }); load(); }
  };

  const rounds = Array.from({ length: t.rounds }, (_, i) => i + 1);
  const myMatch = s.matches.find((m) => m.status === "ready" && (m.p1?.id === s.me || m.p2?.id === s.me));
  const rival = myMatch ? (myMatch.p1?.id === s.me ? myMatch.p2 : myMatch.p1) : null;

  return (
    <div>
      <section className="panel panel-pad" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: "0 0 4px" }}>{t.name}</h2>
        <div className="small muted">{pvpFormatName(t.format)} · {t.status === "open" ? "Inscripciones abiertas" : t.status === "active" ? "En marcha" : t.status === "finished" ? "Terminado" : "Cancelado"}</div>
        {t.winner && <p style={{ margin: "10px 0 0", fontSize: "1.1rem" }}>🏆 Campeón: <b>{t.winner.name}</b></p>}
        {msg && <p className="small" style={{ color: msg.bad ? "var(--danger)" : "var(--ok)", margin: "8px 0 0" }}>{msg.text}</p>}
        {t.status === "open" && (
          <div style={{ marginTop: 12 }}>
            <div className="label">Inscritos ({s.players.length}/{t.max_players})</div>
            <div className="rank-top">{s.players.map((p) => p && <span key={p.id} className="pill">{p.name}</span>)}</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
              {!joined && <button className="btn btn-gold" disabled={busy || s.players.length >= t.max_players} onClick={() => act("join")}>Apuntarme</button>}
              {joined && !t.mine && <button className="btn" disabled={busy} onClick={() => act("leave")}>Salirme</button>}
              {t.mine && <button className="btn btn-gold" disabled={busy || s.players.length < t.min_players} onClick={() => act("start")}>Empezar el torneo</button>}
              {t.mine && <button className="btn btn-danger" disabled={busy} onClick={() => act("cancel")}>Cancelar</button>}
            </div>
            {t.mine && s.players.length < t.min_players && <p className="small muted" style={{ margin: "8px 0 0" }}>Hacen falta al menos {t.min_players} jugadores para empezar.</p>}
          </div>
        )}
        {t.status === "active" && t.mine && <button className="btn btn-danger" style={{ marginTop: 12 }} disabled={busy} onClick={() => act("cancel")}>Cancelar el torneo</button>}
      </section>

      {myMatch && rival && (
        <section className="panel panel-pad" style={{ marginBottom: 12 }}>
          <div className="label">Tu emparejamiento · {roundName(myMatch.round, t.rounds)}</div>
          <p style={{ margin: "4px 0 10px" }}>Juegas contra <b>{rival.name}</b>.</p>
          {myMatch.battle?.status === "active" && <Link className="btn btn-gold" href={`/combate/${myMatch.battle.id}`}>Entrar al combate</Link>}
          {myMatch.battle?.status === "waiting" && myMatch.battle.creator === s.me && <p className="small muted" style={{ margin: 0 }}>Combate creado: esperando a que {rival.name} lo acepte desde esta página.</p>}
          {(!myMatch.battle || (myMatch.battle.status === "waiting" && myMatch.battle.creator !== s.me)) && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {needsTeam && (teams.length ? (
                <select className="input" style={{ maxWidth: 320 }} value={team} onChange={(e) => setTeam(e.target.value)} aria-label="Equipo">
                  <option value="">Elige tu equipo…</option>
                  {teams.map((tm) => {
                    const bad = teamProblems(importTeam(tm.data).sets, (x) => x.nickname || pokemonName(x.species));
                    return <option key={tm.id} value={tm.id} disabled={bad.length > 0}>{tm.name}{bad.length ? ` (no está listo: ${bad[0]})` : ""}</option>;
                  })}
                </select>
              ) : <span className="small muted">No tienes equipos. <Link href="/equipos" className="move-link">Crea uno</Link>.</span>)}
              <button className="btn btn-gold" disabled={busy || (needsTeam && !team)} onClick={() => play(myMatch)}>{myMatch.battle ? "Aceptar el combate" : "Crear el combate"}</button>
            </div>
          )}
          <p className="small muted" style={{ margin: "10px 0 0" }}>Uno de los dos crea el combate y el otro lo acepta. Si no juega, quien espera puede reclamar la victoria dentro del combate. Un empate se repite.</p>
        </section>
      )}

      {t.status !== "open" && (
        <section className="panel panel-pad">
          <div className="label">Cuadro</div>
          <div className="bracket">
            {rounds.map((r) => (
              <div key={r} className="bracket-col">
                <h3>{roundName(r, t.rounds)}</h3>
                {s.matches.filter((m) => m.round === r).map((m) => (
                  <div key={m.id} className={`match ${m.p1?.id === s.me || m.p2?.id === s.me ? "mine" : ""}`}>
                    {[m.p1, m.p2].map((p, i) => (
                      <div key={i} className={`match-p ${!p ? "empty" : m.winner ? (m.winner === p.id ? "win" : "lose") : ""}`}>
                        <span>{p?.name ?? (m.bye && i === 1 ? "Pasa sin jugar" : "Por decidir")}</span>
                      </div>
                    ))}
                    {m.status === "ready" && m.battle && (
                      <div className="match-foot">{m.battle.status === "active" ? <Link href={`/combate/${m.battle.id}`} className="move-link">En juego · ver</Link> : "Reto creado, esperando rival"}</div>
                    )}
                    {m.status === "ready" && !m.battle && <div className="match-foot">Por jugar</div>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
