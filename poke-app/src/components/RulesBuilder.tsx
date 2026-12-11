"use client";
import { useMemo, useState } from "react";
import { CHALLENGES, CLAUSES } from "@/lib/challenges";

// Generador de reglas: eliges el reto y las cláusulas y sale un texto listo para pegar en Discord.
const BASES = CHALLENGES.filter((c) => ["nuzlocke", "hardcore", "soullink", "randomlocke", "genlocke"].includes(c.id));

export default function RulesBuilder() {
  const [base, setBase] = useState("nuzlocke");
  const [game, setGame] = useState("");
  const [mono, setMono] = useState(false);
  const [picked, setPicked] = useState<string[]>(["dupes", "shiny", "statics", "nicknames"]);
  const [copied, setCopied] = useState(false);

  const challenge = BASES.find((c) => c.id === base)!;
  const text = useMemo(() => {
    const lines = [`🎮 Reto: ${challenge.name}${mono ? " + Monotipo" : ""}${game.trim() ? ` · ${game.trim()}` : ""}`, "", "📜 Reglas:"];
    let n = 1;
    for (const r of challenge.rules) lines.push(`${n++}. ${r}`);
    if (mono) lines.push(`${n++}. Solo se pueden usar Pokémon de un tipo, elegido al empezar.`);
    const extra = CLAUSES.filter((c) => picked.includes(c.id));
    if (extra.length) {
      lines.push("", "➕ Cláusulas:");
      for (const c of extra) lines.push(`• ${c.name}: ${c.text}`);
    }
    lines.push("", "— Generado en Poke KBT");
    return lines.join("\n");
  }, [challenge, mono, game, picked]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {}
  }

  return (
    <div className="rules-builder">
      <div>
        <label className="small muted">Reto base</label>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "6px 0 14px" }}>
          {BASES.map((c) => (
            <button key={c.id} className={`chip ${base === c.id ? "active" : ""}`} onClick={() => setBase(c.id)}>{c.name}</button>
          ))}
        </div>
        <label className="small muted" htmlFor="rb-game">Juego (opcional)</label>
        <input id="rb-game" className="input" style={{ margin: "6px 0 14px" }} placeholder="Por ejemplo: Platino, Radical Red…" value={game} onChange={(e) => setGame(e.target.value)} maxLength={60} />
        <label className="small muted">Cláusulas</label>
        <div className="clause-list">
          <label className="clause"><input type="checkbox" checked={mono} onChange={() => setMono(!mono)} /> <span><b>Monotipo</b><small>Solo Pokémon de un tipo.</small></span></label>
          {CLAUSES.map((c) => (
            <label key={c.id} className="clause">
              <input type="checkbox" checked={picked.includes(c.id)} onChange={() => toggle(c.id)} />
              <span><b>{c.name}{c.hardcore ? " 🔥" : ""}</b><small>{c.text}</small></span>
            </label>
          ))}
        </div>
      </div>
      <div className="rules-out">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <b>Tus reglas</b>
          <button className="btn btn-gold" onClick={copy}>{copied ? "¡Copiado!" : "Copiar reglas"}</button>
        </div>
        <pre>{text}</pre>
      </div>
    </div>
  );
}
