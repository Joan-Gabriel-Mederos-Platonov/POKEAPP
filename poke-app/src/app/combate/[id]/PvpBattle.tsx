"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { battlesApi } from "@/lib/client-api";
import { swapSides } from "@/lib/battle/protocol";
import { useBattlePlayback, type FxRunner } from "@/lib/battle/playback";
import { sceneFor } from "@/lib/battle/fx";
import { PVP_POLL_MS, pvpFormatName, type BattleView } from "@/lib/pvp";
import { BattleBoard, playFxSound, useBattleMusic } from "../BattleView";

export default function PvpBattle({ id }: { id: string }) {
  const [view, setView] = useState<BattleView | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState("");
  const seq = useRef<number | null>(null);
  const [, setTick] = useState(0);
  useEffect(() => { const i = setInterval(() => setTick((n) => n + 1), 20_000); return () => clearInterval(i); }, []);

  const load = useCallback(async () => {
    const r = await battlesApi<{ battle: BattleView; same: boolean }>("state", { id, seq: seq.current ?? undefined });
    if (!r.ok) { setError(r.error ?? "Error del servidor."); return; }
    if (r.same || !r.battle) return;
    seq.current = r.battle.seq;
    setView(r.battle);
    setError("");
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, PVP_POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const log = useMemo(() => (!view ? "" : view.side === "p2" ? swapSides(view.log) : view.log), [view]);
  // Al entrar con el combate ya empezado se muestra tal cual; lo nuevo se anima paso a paso
  const runner: FxRunner = useRef(null);
  const { state, fx, busy } = useBattlePlayback(log, { instantFirst: true, onFx: playFxSound, runner });
  const finishedNow = view?.status === "finished" && !busy;
  useBattleMusic(view?.code ?? id, !!view && view.status === "active", finishedNow ? (view?.winner === "me" ? "win" : view?.winner === "tie" ? "tie" : "lose") : null);
  const request = useMemo(() => (view?.request ? JSON.parse(view.request) : null), [view]);

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setSending(true); setActionError("");
    const r = await battlesApi<{ seq: number }>(action, { id, ...extra });
    setSending(false);
    if (!r.ok) { setActionError(r.error ?? "Error del servidor."); return; }
    seq.current = null;
    await load();
  };

  if (error && !view) return <section className="panel panel-pad" style={{ marginTop: 14 }}><p style={{ margin: 0 }}>{error}</p></section>;
  if (!view) return <p className="muted small" style={{ marginTop: 14 }}>Cargando el combate…</p>;

  const finished = finishedNow;
  const idleMin = Math.floor((Date.now() - new Date(view.updated_at).getTime()) / 60000);
  const waitingText = sending ? "Enviando…" : view.chosen ? `Has elegido. Esperando a ${view.opponent}…` : request?.wait ? `Esperando a ${view.opponent}…` : `Esperando a ${view.opponent}…`;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap", margin: "8px 0 14px" }}>
        <h1 style={{ margin: 0, fontSize: "1.6rem" }}>{view.me} <span className="muted" style={{ fontWeight: 500 }}>contra</span> {view.opponent}</h1>
        <span className="small muted">{pvpFormatName(view.format)} · código <span className="mono">{view.code}</span></span>
      </div>
      {actionError && <p className="small" style={{ color: "var(--danger)" }}>{actionError}</p>}
      <BattleBoard
        state={state} raw={log} request={request} canAct={view.status !== "finished" && !view.chosen && !sending && !!request} fx={fx} busy={busy} scene={sceneFor(view.code).id} runner={runner}
        waitingText={waitingText}
        onChoose={(c) => act("choose", { choice: c })}
        finished={finished ? (
          <div style={{ textAlign: "center" }}>
            <h2 style={{ margin: "4px 0 6px" }}>{view.winner === "me" ? "¡Has ganado! 🎉" : view.winner === "tie" ? "Empate" : `Ha ganado ${view.opponent}`}</h2>
            <p className="small muted">Combate terminado en {view.turn} turnos.</p>
            <Link href="/combate?modo=miembros" className="btn btn-gold">Volver a combates</Link>
          </div>
        ) : undefined}
        footer={<>
          {view.chosen && view.status === "active" && <button type="button" className="btn" disabled={sending} onClick={() => act("undo")}>Cambiar mi elección</button>}
          {view.canClaim && <button type="button" className="btn btn-gold" onClick={() => act("claim")}>Reclamar la victoria</button>}
          <button type="button" className="btn btn-danger" onClick={() => { if (window.confirm("¿Seguro que quieres rendirte?")) act("forfeit"); }}>Rendirse</button>
        </>}
        notice={!view.canClaim && view.status === "active" && (view.chosen || request?.wait) && idleMin >= 1 ? <p className="small muted" style={{ textAlign: "center" }}>{view.opponent} lleva {idleMin} min sin jugar. A los 3 min podrás reclamar la victoria.</p> : view.canClaim ? <p className="small" style={{ textAlign: "center", color: "var(--yellow)" }}>{view.opponent} lleva más de 3 minutos sin jugar. Puedes reclamar la victoria.</p> : null}
      />
    </>
  );
}
