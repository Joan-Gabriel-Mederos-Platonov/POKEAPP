"use client";
import { useEffect, useState } from "react";
import { gamesApi } from "@/lib/client-api";
import { spriteUrl } from "@/lib/pokemon";

type Q = { text: string; image?: number; silhouette?: boolean; options: string[] };
type Result = { answers: number[]; score: number; correct: number[]; explain: string[] };
type Data = { week: string; questions: Q[]; result: Result | null; weekBoard: { name: string; score: number; me: boolean }[]; allBoard: { name: string; score: number; weeks: number; me: boolean }[] };

export default function Trivia() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [picks, setPicks] = useState<(number | null)[]>([null, null, null, null, null]);
  const [busy, setBusy] = useState(false);

  const load = () => gamesApi<Data>("trivia").then((r) => { if (r.ok) setData(r as unknown as Data); else setError(r.error ?? "Error del servidor."); });
  useEffect(() => { load(); }, []);

  const send = async () => {
    if (!data || picks.some((p) => p === null)) return;
    setBusy(true);
    const r = await gamesApi("trivia_answer", { answers: picks });
    setBusy(false);
    if (!r.ok) return setError(r.error ?? "Error del servidor.");
    load();
  };

  if (error && !data) return <section className="panel panel-pad"><p style={{ margin: 0 }}>{error}</p></section>;
  if (!data) return <p className="muted small">Cargando la trivia…</p>;
  const res = data.result;
  const weekNum = data.week.split("-W")[1];

  return (
    <div className="grid stack-sm" style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(260px, 1fr)", alignItems: "start" }}>
      <div>
        {res && (
          <section className="panel panel-pad trivia-score">
            <span className="trivia-big">{res.score}/5</span>
            <div><b>{res.score === 5 ? "¡Perfecto! Eres un maestro Pokémon." : res.score >= 3 ? "¡Muy bien!" : "La próxima semana irá mejor."}</b><div className="small muted">Ya has jugado la semana {weekNum}. Vuelve el lunes para 5 preguntas nuevas.</div></div>
          </section>
        )}
        {data.questions.map((q, i) => (
          <section key={i} className="panel panel-pad trivia-q">
            <div className="label">Pregunta {i + 1} de 5</div>
            <div className="trivia-head">
              {q.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img loading="lazy" decoding="async" src={spriteUrl(q.image)} alt="" width={96} height={96} className={q.silhouette && !res ? "silhouette" : ""} />
              )}
              <h2>{q.text}</h2>
            </div>
            <div className="trivia-options">
              {q.options.map((o, j) => {
                const cls = res ? (j === res.correct[i] ? "right" : j === res.answers[i] ? "wrong" : "") : picks[i] === j ? "on" : "";
                return <button key={j} type="button" className={`trivia-opt ${cls}`} disabled={!!res} onClick={() => setPicks((p) => p.map((x, k) => (k === i ? j : x)))}>{o}</button>;
              })}
            </div>
            {res && <p className="small muted" style={{ margin: "10px 0 0" }}>{res.answers[i] === res.correct[i] ? "✓ " : "✗ "}{res.explain[i]}</p>}
          </section>
        ))}
        {!res && (
          <>
            {error && <p className="small" style={{ color: "var(--danger)" }}>{error}</p>}
            <button type="button" className="btn btn-gold" onClick={send} disabled={busy || picks.some((p) => p === null)}>
              {picks.some((p) => p === null) ? `Responde todas (${picks.filter((p) => p !== null).length}/5)` : busy ? "Enviando…" : "Enviar respuestas"}
            </button>
          </>
        )}
      </div>
      <aside>
        <section className="panel panel-pad">
          <h2 className="section-title">Esta semana</h2>
          {data.weekBoard.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Nadie ha jugado todavía. ¡Sé el primero!</p> : (
            <ol className="board">{data.weekBoard.map((b, i) => <li key={i} className={b.me ? "me" : ""}><span>{b.name}</span><b>{b.score}/5</b></li>)}</ol>
          )}
        </section>
        <section className="panel panel-pad" style={{ marginTop: 14 }}>
          <h2 className="section-title">Clasificación general</h2>
          {data.allBoard.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Aún no hay puntos.</p> : (
            <ol className="board">{data.allBoard.map((b, i) => <li key={i} className={b.me ? "me" : ""}><span>{b.name} <span className="muted small">· {b.weeks} sem.</span></span><b>{b.score}</b></li>)}</ol>
          )}
        </section>
      </aside>
    </div>
  );
}
