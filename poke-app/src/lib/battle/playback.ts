"use client";
// Poke KBT · src/lib/battle/playback.ts
// Reproduce el combate paso a paso: aplica las líneas del protocolo una a una y, cuando una línea tiene
// animación (ataque, golpe, cambio…), espera a que termine antes de seguir. Así se ve como en Showdown.
import { useEffect, useRef, useState } from "react";
import { initialState, reduce, type BState } from "./protocol";
import { fxFor, type Fx } from "./fx";

export type Playback = { state: BState; fx: Fx | null; busy: boolean };

/**
 * log: todo el protocolo recibido hasta ahora (va creciendo).
 * instantFirst: si la primera vez ya llega un combate empezado (al recargar la página), se aplica sin animar.
 * onFx: para los sonidos.
 */
export type FxRunner = { current: ((fx: Fx, state: BState) => Promise<void> | void) | null };

export function useBattlePlayback(log: string, { instantFirst = false, onFx, runner, spectator = false }: { instantFirst?: boolean; onFx?: (fx: Fx) => void; runner?: FxRunner; spectator?: boolean } = {}): Playback {
  const [view, setView] = useState<Playback>({ state: initialState(spectator), fx: null, busy: false });
  const st = useRef<BState>(initialState(spectator));
  const lines = useRef<string[]>([]);
  const idx = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);
  const fxId = useRef(0);
  const onFxRef = useRef(onFx);
  onFxRef.current = onFx;

  useEffect(() => {
    const next = log ? log.split("\n") : [];
    // Otro combate (el registro ha encogido): empezar de cero
    if (next.length < idx.current) {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null; st.current = initialState(spectator); idx.current = 0; first.current = true;
    }
    lines.current = next;
    // Ojo: aquí NO se respeta "reducir movimiento" del sistema: las animaciones son lo esencial del combate
    // (si no, quien tiene esa opción activada solo vería saltar la barra de vida).

    if (first.current && instantFirst) {
      first.current = false;
      if (idx.current < next.length) {
        st.current = reduce(st.current, next.slice(idx.current).join("\n"));
        idx.current = next.length;
      }
      setView({ state: st.current, fx: null, busy: false });
      return;
    }
    first.current = false;
    if (timer.current) return; // ya se está reproduciendo: seguirá con las líneas nuevas

    const pump = () => {
      timer.current = null;
      const all = lines.current;
      while (idx.current < all.length) {
        const line = all[idx.current++];
        const prev = st.current;
        st.current = reduce(st.current, line);
        const fx = fxFor(line, ++fxId.current, st.current, prev);
        // Con la pestaña oculta no se anima (se aplica todo de golpe)
        if (fx && document.visibilityState === "visible") {
          setView({ state: st.current, fx, busy: true });
          onFxRef.current?.(fx);
          // La animación de Showdown dice cuándo termina; si no hay escena, se espera lo previsto (con tope)
          const run = runner?.current?.(fx, st.current);
          if (run && typeof (run as Promise<void>).then === "function") {
            let done = false;
            const next = () => { if (done) return; done = true; if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(pump, 120); };
            timer.current = setTimeout(next, 4500);
            (run as Promise<void>).then(next, next);
          } else timer.current = setTimeout(pump, fx.ms);
          return;
        }
      }
      setView({ state: st.current, fx: null, busy: false });
    };
    pump();
  }, [log, instantFirst]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return view;
}
