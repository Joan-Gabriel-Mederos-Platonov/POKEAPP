"use client";
import Link from "next/link";
import { spriteUrl } from "@/lib/pokemon";
import { teamGenProblems } from "@/lib/gens";
import { formatName, importTeam, teamProblems, type SavedTeam } from "@/lib/teams";
import { pokemonName } from "@/components/PokemonPicker";

export const problemsOf = (t: SavedTeam, gen = 0) => {
  const sets = importTeam(t.data).sets;
  return [...teamProblems(sets, (s) => s.nickname || pokemonName(s.species)), ...teamGenProblems(sets, gen, pokemonName)];
};

/** Fila de 6 sprites del equipo. */
export function TeamSprites({ data, size = 40 }: { data: string; size?: number }) {
  const sets = importTeam(data).sets;
  return (
    <span className="pick-sprites">
      {sets.map((s, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={spriteUrl(s.species)} alt="" width={size} height={size} loading="lazy" />
      ))}
    </span>
  );
}

/** Tarjetas para elegir uno de tus equipos, con sprites y comprobación visible. */
export default function TeamCards({ teams, value, onChange, extra, gen = 0 }: { teams: SavedTeam[] | null; value: string; onChange: (id: string) => void; extra?: React.ReactNode; gen?: number }) {
  if (teams === null) return <p className="small muted">Cargando tus equipos…</p>;
  if (!teams.length) return <p className="small muted">Aún no tienes equipos guardados. <Link href="/equipos" className="move-link">Crea uno en el teambuilder</Link>.</p>;
  return (
    <div className="pick-grid">
      {extra}
      {teams.map((t) => {
        const bad = problemsOf(t, gen);
        return (
          <button key={t.id} type="button" className={`card pick ${value === t.id ? "on" : ""} ${bad.length ? "pick-bad" : ""}`} onClick={() => onChange(t.id)} disabled={bad.length > 0} title={bad.join(" ")}>
            <b>{t.name}</b>
            <span className="small muted">{formatName(t.format)}</span>
            <TeamSprites data={t.data} />
            <span className={`pill ${bad.length ? "bad" : "teal"}`}>{bad.length ? bad[0] : "Equipo listo"}</span>
          </button>
        );
      })}
    </div>
  );
}
