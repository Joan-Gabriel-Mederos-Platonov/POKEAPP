"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { teamsApi } from "@/lib/client-api";
import { formatName, importTeam, teamProblems, type SavedTeam } from "@/lib/teams";
import { pokemonName } from "@/components/PokemonPicker";

const problemsOf = (t: SavedTeam) => teamProblems(importTeam(t.data).sets, (s) => s.nickname || pokemonName(s.species));
import { spriteUrl } from "@/lib/pokemon";
import type { BattleSetup as Setup, Difficulty } from "@/lib/battle/engine";
import BattleView from "./BattleView";

export default function BattleSetup({ playerName, initialTeam }: { playerName: string; initialTeam: string }) {
  const [teams, setTeams] = useState<SavedTeam[] | null>(null);
  const [error, setError] = useState("");
  const [pick, setPick] = useState<string>(initialTeam || "random");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [battle, setBattle] = useState<{ setup: Setup; key: number } | null>(null);

  useEffect(() => {
    teamsApi<{ teams: SavedTeam[] }>("list").then((r) => {
      if (r.ok) setTeams((r.teams ?? []).filter((t) => importTeam(t.data).sets.length > 0));
      else { setTeams([]); setError(r.error ?? ""); }
    });
  }, []);

  const start = () => {
    if (pick === "random") return setBattle({ setup: { mode: "random" }, key: Date.now() });
    const t = teams?.find((x) => x.id === pick);
    if (t) setBattle({ setup: { mode: "team", team: t.data }, key: Date.now() });
  };

  if (battle) return <BattleView key={battle.key} setup={battle.setup} playerName={playerName} difficulty={difficulty} onExit={() => setBattle(null)} onRematch={() => setBattle({ ...battle, key: Date.now() })} />;

  return (
    <section className="panel panel-pad">
      <h2 className="section-title">Prepara el combate</h2>
      <div className="label" style={{ marginBottom: 8 }}>Tu equipo</div>
      <div className="pick-grid">
        <button type="button" className={`card pick ${pick === "random" ? "on" : ""}`} onClick={() => setPick("random")}>
          <b>Equipo aleatorio</b>
          <span className="small muted">Como en Random Battle: tú y la IA recibís un equipo al azar ya preparado.</span>
        </button>
        {(teams ?? []).map((t) => {
          const bad = problemsOf(t);
          return (
          <button key={t.id} type="button" className={`card pick ${pick === t.id ? "on" : ""}`} onClick={() => setPick(t.id)} disabled={bad.length > 0} title={bad.join(" ")} style={bad.length ? { opacity: .6, cursor: "not-allowed" } : undefined}>
            <b>{t.name}</b>
            <span className="small muted">{formatName(t.format)}</span>
            {bad.length > 0 && <span className="small" style={{ color: "var(--danger)" }}>No está listo: {bad[0]}</span>}
            <span className="pick-sprites">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {importTeam(t.data).sets.map((s, i) => <img key={i} src={spriteUrl(s.species)} alt="" width={40} height={40} />)}
            </span>
          </button>
          );
        })}
      </div>
      {teams === null && <p className="small muted">Cargando tus equipos…</p>}
      {error && <p className="small" style={{ color: "var(--danger)" }}>{error}</p>}
      {teams && teams.length === 0 && !error && <p className="small muted">Aún no tienes equipos guardados. <Link href="/equipos" className="move-link">Crea uno en el teambuilder</Link>.</p>}
      {pick !== "random" && <p className="small muted">Con tu equipo, la IA usa un equipo aleatorio a nivel 100 con el mismo número de Pokémon que el tuyo.</p>}

      <div className="label" style={{ margin: "18px 0 8px" }}>Dificultad de la IA</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button type="button" className={`chip ${difficulty === "easy" ? "active" : ""}`} onClick={() => setDifficulty("easy")}>Fácil: elige al azar</button>
        <button type="button" className={`chip ${difficulty === "normal" ? "active" : ""}`} onClick={() => setDifficulty("normal")}>Normal: piensa sus jugadas</button>
      </div>
      <button type="button" className="btn btn-gold" style={{ marginTop: 20 }} onClick={start} disabled={pick !== "random" && !teams?.some((t) => t.id === pick && !problemsOf(t).length)}>¡A combatir!</button>
    </section>
  );
}
