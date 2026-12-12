"use client";
import { useMemo, useState } from "react";
import { pct, progressFor, type Progress } from "@/lib/dex";

function Bar({ p }: { p: Progress }) {
  const caughtPct = p.total ? (p.caught / p.total) * 100 : 0;
  const seenPct = p.total ? (p.seen / p.total) * 100 : 0;
  return (
    <div className="dexbar">
      <div className="dexbar-top"><b>{p.name}</b><span className="mono small">{p.caught}/{p.total} · {pct(p)} %</span></div>
      <div className="dexbar-track" role="progressbar" aria-valuenow={pct(p)} aria-valuemin={0} aria-valuemax={100} aria-label={p.name}>
        <i className="seen" style={{ width: `${seenPct}%` }} />
        <i className="caught" style={{ width: `${caughtPct}%` }} />
      </div>
      <div className="small muted">Vistos {p.seen} · Capturados {p.caught}</div>
    </div>
  );
}

/** Progreso de la Pokédex personal: nacional, por generación y por juego (Pokédex regional). */
export default function DexProgress({ seen, caught }: { seen: Set<number>; caught: Set<number> }) {
  const [tab, setTab] = useState<"gen" | "game">("gen");
  const prog = useMemo(() => progressFor({ seen: [...seen], caught: [...caught] }), [seen, caught]);
  return (
    <div className="panel panel-pad" style={{ marginBottom: 18 }}>
      <Bar p={prog.national} />
      <div className="tabbar" style={{ margin: "16px 0 12px" }}>
        <button className={tab === "gen" ? "active" : ""} onClick={() => setTab("gen")}>Por generación</button>
        <button className={tab === "game" ? "active" : ""} onClick={() => setTab("game")}>Por región y juego</button>
      </div>
      <div className="dexbar-grid">
        {(tab === "gen" ? prog.byGen : prog.byGame).map((p) => <Bar key={p.name} p={p} />)}
      </div>
    </div>
  );
}
