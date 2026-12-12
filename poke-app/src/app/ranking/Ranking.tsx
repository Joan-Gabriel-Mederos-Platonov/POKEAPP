"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { spriteUrl } from "@/lib/pokemon";

type Row = {
  id: string; pos: number; name: string; games: number; wins: number; losses: number; ties: number; rate: number; streak: number; bestStreak: number; tournamentsWon: number;
  top: { species: string; count: number; id: number | null }[];
  profile: { display_name: string; avatar_pokemon: number | null; favorite_pokemon: number | null; avatar_v: number | null; id: string } | null;
};
type Recent = { id: string; format: string; p1: string; p2: string; winner: string | null; turns: number; at: string; tournament: boolean };

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "ahora" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
};
const medal = ["🥇", "🥈", "🥉"];

export default function Ranking() {
  const [data, setData] = useState<{ me: string; board: Row[]; recent: Recent[] } | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/ranking", { method: "POST" }).then((r) => r.json()).then((r) => { if (r.ok) setData(r); else setError(r.error ?? "Error del servidor."); }).catch(() => setError("No hay conexión. Inténtalo de nuevo."));
  }, []);

  if (error) return <section className="panel panel-pad"><p style={{ margin: 0 }}>{error}</p></section>;
  if (!data) return <p className="muted small">Cargando el ranking…</p>;
  if (!data.board.length) return <section className="panel panel-pad"><p style={{ margin: 0 }}>Todavía no hay combates terminados. Reta a alguien en <Link href="/combate?modo=miembros" className="move-link">Combates</Link> o apúntate a un <Link href="/torneos" className="move-link">torneo</Link>.</p></section>;

  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(260px, 1fr)", alignItems: "start" }}>
      <section className="panel panel-pad">
        <div className="label">Clasificación del grupo</div>
        <div className="rank-list">
          {data.board.map((r) => (
            <div key={r.id} className={`rank-row ${r.id === data.me ? "me" : ""}`}>
              <button type="button" className="rank-main" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
                <span className="rank-pos">{medal[r.pos - 1] ?? r.pos}</span>
                {r.profile ? <Avatar profile={r.profile} size={34} /> : <span style={{ width: 34 }} />}
                <span className="rank-name">{r.name}{r.tournamentsWon > 0 && <span title="Torneos ganados"> 🏆×{r.tournamentsWon}</span>}</span>
                <span className="rank-wl"><b>{r.wins}</b> V · {r.losses} D{r.ties > 0 && ` · ${r.ties} E`}</span>
                <span className="rank-rate">{Math.round(r.rate * 100)} %</span>
              </button>
              {open === r.id && (
                <div className="rank-detail">
                  <div className="small muted">{r.games} combates · racha actual <b>{r.streak}</b> · mejor racha <b>{r.bestStreak}</b></div>
                  <div className="label" style={{ marginTop: 8 }}>Pokémon más usados</div>
                  {r.top.length ? (
                    <div className="rank-top">
                      {r.top.map((t) => (
                        <span key={t.species} className="pill" title={`${t.count} combates`}>
                          {t.id && /* eslint-disable-next-line @next/next/no-img-element */ <img src={spriteUrl(t.id)} alt="" width={28} height={28} style={{ imageRendering: "pixelated" }} />}
                          {t.species} ×{t.count}
                        </span>
                      ))}
                    </div>
                  ) : <p className="small muted" style={{ margin: 0 }}>Sin datos todavía.</p>}
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="small muted" style={{ margin: "10px 0 0" }}>Se ordena por victorias; si empatan, por porcentaje. Pulsa a un miembro para ver sus rachas y Pokémon.</p>
      </section>
      <section className="panel panel-pad">
        <div className="label">Últimos combates</div>
        {data.recent.map((r) => (
          <div key={r.id} className="rank-recent">
            <div><b>{r.winner ?? "Empate"}</b>{r.winner && <> venció a {r.winner === r.p1 ? r.p2 : r.p1}</>}{r.tournament && " 🏆"}</div>
            <div className="small muted">{r.format} · {r.turns} turnos · {ago(r.at)}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
