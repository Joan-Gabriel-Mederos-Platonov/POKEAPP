"use client";
import { useEffect, useRef, useState } from "react";
import { quizApi } from "@/lib/jugar-api";
import { spriteUrl } from "@/lib/pokemon";

type Mode = { id: string; label: string; text: string };
type Q = { id: number; options: string[] };
type Row = { name: string; score: number; ms: number; plays: number; me: boolean };
const CRIES = "https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest";
const secs = (ms: number) => (ms / 1000).toFixed(1).replace(".", ",") + " s";

/** Dibuja el sprite a muy baja resolución y lo escala sin suavizar (efecto pixelado). */
function Pixelated({ id, size }: { id: number; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const img = new Image(); img.crossOrigin = "anonymous"; img.src = spriteUrl(id);
    img.onload = () => {
      const c = ref.current; const x = c?.getContext("2d"); if (!c || !x) return;
      c.width = size; c.height = size; x.imageSmoothingEnabled = true; x.clearRect(0, 0, size, size);
      x.drawImage(img, 0, 0, size, size);
    };
  }, [id, size]);
  return <canvas ref={ref} width={size} height={size} />;
}

export default function Quiz({ modes, names }: { modes: Mode[]; names: Record<number, string> }) {
  const [mode, setMode] = useState(modes[0].id);
  const [board, setBoard] = useState<Row[] | null>(null);
  const [qs, setQs] = useState<Q[] | null>(null);
  const [seed, setSeed] = useState("");
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [result, setResult] = useState<{ score: number; ms: number; correct: number[] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const t0 = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);

  const loadBoard = (m: string) => { setBoard(null); quizApi<{ board: Row[] }>("board", { mode: m }).then((r) => { if (r.ok) setBoard(r.board ?? []); else setError(r.error ?? "Error del servidor."); }); };
  useEffect(() => { loadBoard(mode); }, [mode]);

  const play = (id: number) => { audio.current?.pause(); const a = new Audio(`${CRIES}/${id}.ogg`); a.volume = 0.6; audio.current = a; a.play().catch(() => setError("No se pudo reproducir el grito. Comprueba el sonido.")); };
  useEffect(() => { if (qs && mode === "cry" && !revealed && !result) play(qs[i].id); }, [qs, i]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setBusy(true); setError("");
    const r = await quizApi<{ seed: string; questions: Q[] }>("start", { mode });
    setBusy(false);
    if (!r.ok || !r.questions) return setError(r.error ?? "Error del servidor.");
    setSeed(r.seed ?? ""); setQs(r.questions); setI(0); setPicks([]); setRevealed(false); setResult(null); t0.current = Date.now();
  };
  const choose = (j: number) => { if (revealed) return; setPicks((p) => [...p, j]); setRevealed(true); };
  const next = async () => {
    if (!qs) return;
    if (i + 1 < qs.length) { setI(i + 1); setRevealed(false); return; }
    const ms = Date.now() - t0.current;
    setBusy(true);
    const r = await quizApi<{ score: number; correct: number[]; board: Row[] }>("finish", { mode, seed, answers: picks, ms });
    setBusy(false);
    if (!r.ok) return setError(r.error ?? "Error del servidor.");
    setResult({ score: r.score ?? 0, ms, correct: r.correct ?? [] }); setBoard(r.board ?? []); setQs(null);
  };

  // La corrección de cada pregunta la da el servidor al terminar; durante la partida solo se enseña el sprite entero.
  const q = qs?.[i];
  return (
    <div className="grid stack-sm" style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(260px, 1fr)", alignItems: "start" }}>
      <div>
        <div className="quiz-modes">
          {modes.map((m) => <button key={m.id} type="button" className={`chip ${mode === m.id ? "active" : ""}`} disabled={!!qs} onClick={() => { setMode(m.id); setResult(null); setError(""); }}>{m.label}</button>)}
        </div>
        {!qs && (
          <section className="panel panel-pad">
            {result ? (
              <>
                <h2 className="section-title">{result.score}/10 en {secs(result.ms)}</h2>
                <p className="small muted">{result.score === 10 ? "¡Perfecto! Eres un maestro Pokémon." : result.score >= 7 ? "¡Muy bien!" : "Sigue practicando, ¡puedes mejorar!"}</p>
              </>
            ) : <p style={{ marginTop: 0 }}>{modes.find((m) => m.id === mode)?.text}</p>}
            {error && <p className="small" style={{ color: "var(--danger)" }}>{error}</p>}
            <button type="button" className="btn btn-gold" onClick={start} disabled={busy}>{busy ? "Cargando…" : result ? "Jugar otra vez" : "Empezar (10 preguntas)"}</button>
          </section>
        )}
        {qs && q && (
          <section className="panel panel-pad">
            <div className="quiz-bar"><i style={{ width: `${((i + (revealed ? 1 : 0)) / qs.length) * 100}%` }} /></div>
            <div className="label">Pregunta {i + 1} de {qs.length}</div>
            <div className="quiz-stage">
              {mode === "cry" && !revealed ? (
                <div className="quiz-cry"><button type="button" className="btn" onClick={() => play(q.id)} aria-label="Repetir grito">🔊</button><span className="small muted">Toca para repetirlo</span></div>
              ) : mode === "pixel" && !revealed ? (
                <Pixelated id={q.id} size={14} />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={spriteUrl(q.id)} alt="" className={mode === "blur" && !revealed ? "quiz-blur" : ""} width={200} height={200} />
              )}
            </div>
            <div className="trivia-options">
              {q.options.map((o, j) => <button key={j} type="button" className={`trivia-opt ${revealed && picks[i] === j ? "on" : ""}`} disabled={revealed} onClick={() => choose(j)}>{o}</button>)}
            </div>
            {revealed && (
              <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <span className="small muted">{q.options[picks[i]] === names[q.id] ? "✓ ¡Correcto! " : "✗ "}Era <b>{names[q.id]}</b>.</span>
                <button type="button" className="btn btn-gold" onClick={next} disabled={busy}>{i + 1 < qs.length ? "Siguiente" : busy ? "Enviando…" : "Ver resultado"}</button>
              </div>
            )}
            {error && <p className="small" style={{ color: "var(--danger)" }}>{error}</p>}
          </section>
        )}
      </div>
      <aside>
        <section className="panel panel-pad">
          <h2 className="section-title">Ranking · {modes.find((m) => m.id === mode)?.label}</h2>
          {!board ? <p className="small muted" style={{ margin: 0 }}>Cargando…</p> : board.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Nadie ha jugado este modo todavía.</p> : (
            <ol className="board">{board.map((b, k) => <li key={k} className={b.me ? "me" : ""}><span>{b.name} <span className="muted small">· {secs(b.ms)}</span></span><b>{b.score}/10</b></li>)}</ol>
          )}
          <p className="small muted" style={{ marginBottom: 0 }}>Se cuenta la mejor partida de cada miembro: más aciertos y, a igualdad, menos tiempo.</p>
        </section>
      </aside>
    </div>
  );
}
