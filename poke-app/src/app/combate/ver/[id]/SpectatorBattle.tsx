"use client";
// Poke KBT · modo espectador: se ve en directo un combate de otros miembros (solo lectura, registro público).
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { battlesApi } from "@/lib/client-api";
import { useBattlePlayback, type FxRunner } from "@/lib/battle/playback";
import { sceneFor } from "@/lib/battle/fx";
import { PVP_POLL_MS, pvpFormatName, type SpectatorView } from "@/lib/pvp";
import { BattleBoard, playFxSound } from "../../BattleView";

export default function SpectatorBattle({ id }: { id: string }) {
  const [view, setView] = useState<SpectatorView | null>(null);
  const [error, setError] = useState("");
  const seq = useRef<number | null>(null);
  const stop = useRef(false);
  const runner: FxRunner = useRef(null);

  const load = useCallback(async () => {
    const r = await battlesApi<{ battle: SpectatorView; same: boolean }>("watch", { id, seq: seq.current ?? undefined });
    if (!r.ok) { setError(r.error ?? "Error del servidor."); return; }
    if (r.same || !r.battle) return;
    seq.current = r.battle.seq;
    if (r.battle.status === "finished") stop.current = true; // ya no habrá más jugadas
    setView(r.battle);
    setError("");
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible" && !stop.current) load(); }, PVP_POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  // Al entrar con el combate ya empezado se muestra tal cual; lo nuevo se anima paso a paso
  const { state, fx, busy } = useBattlePlayback(view?.log ?? "", { instantFirst: true, onFx: playFxSound, runner, spectator: true });

  if (error && !view) return <section className="panel panel-pad" style={{ marginTop: 14 }}><p style={{ margin: 0 }}>{error}</p></section>;
  if (!view) return <p className="muted small" style={{ marginTop: 14 }}>Cargando el combate…</p>;

  const over = view.status === "finished" && !busy;
  const champion = view.winner === "p1" ? view.p1 : view.winner === "p2" ? view.p2 : "";
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap", margin: "8px 0 14px" }}>
        <h1 style={{ margin: 0, fontSize: "1.6rem" }}>{view.p1} <span className="muted" style={{ fontWeight: 500 }}>contra</span> {view.p2}</h1>
        <span className="small muted">👁 Modo espectador · {pvpFormatName(view.format)}</span>
      </div>
      {view.mine && <p className="small muted" style={{ marginTop: 0 }}>Este combate es tuyo: <Link href={`/combate/${view.id}`} className="move-link">ir a jugarlo</Link>.</p>}
      <BattleBoard
        state={state} raw={view.log} request={null} canAct={false} onChoose={() => {}} fx={fx} busy={busy} scene={sceneFor(view.code).id} runner={runner} spectator
        waitingText={view.status === "finished" ? "El combate ha terminado." : "Mirando en directo. Se actualiza solo cada pocos segundos."}
        finished={over ? (
          <div style={{ textAlign: "center" }}>
            <h2 style={{ margin: "4px 0 6px" }}>{champion ? `¡Ha ganado ${champion}!` : "Empate"}</h2>
            <p className="small muted">Combate terminado en {view.turn} turnos.</p>
            <Link href="/combate?modo=miembros" className="btn btn-gold">Volver a combates</Link>
          </div>
        ) : undefined}
      />
    </>
  );
}
