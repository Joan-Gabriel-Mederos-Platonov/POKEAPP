"use client";
// Poke KBT · Pokédex personal en el navegador: carga una vez, cambia al instante y guarda en el servidor.
import { useCallback, useEffect, useState } from "react";
import { dexApi } from "./client-api";
import type { DexState } from "./dex";

export function useDex() {
  const [seen, setSeen] = useState<Set<number>>(new Set());
  const [caught, setCaught] = useState<Set<number>>(new Set());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    dexApi<{ seen: number[]; caught: number[] }>("get").then((r) => {
      if (!alive) return;
      if (r.ok) { setSeen(new Set(r.seen)); setCaught(new Set(r.caught)); setReady(true); }
      else setError(r.error ?? "No se pudo cargar tu Pokédex.");
    });
    return () => { alive = false; };
  }, []);

  const stateOf = useCallback((n: number): DexState => (caught.has(n) ? "caught" : seen.has(n) ? "seen" : "none"), [seen, caught]);

  const apply = useCallback(async (dexes: number[], state: DexState) => {
    // Cambio inmediato en pantalla; si el servidor falla, se vuelve a cargar lo guardado.
    const s = new Set(seen), c = new Set(caught);
    for (const n of dexes) {
      if (state === "none") { s.delete(n); c.delete(n); }
      else if (state === "seen") { s.add(n); c.delete(n); }
      else { s.add(n); c.add(n); }
    }
    setSeen(s); setCaught(c);
    const r = await dexApi<{ seen: number[]; caught: number[] }>(dexes.length === 1 ? "set" : "bulk", dexes.length === 1 ? { dex: dexes[0], state } : { dexes, state });
    if (!r.ok) {
      setError(r.error ?? "No se pudo guardar.");
      const back = await dexApi<{ seen: number[]; caught: number[] }>("get");
      if (back.ok) { setSeen(new Set(back.seen)); setCaught(new Set(back.caught)); }
    } else setError("");
  }, [seen, caught]);

  const cycle = useCallback((n: number) => apply([n], stateOf(n) === "none" ? "seen" : stateOf(n) === "seen" ? "caught" : "none"), [apply, stateOf]);

  return { seen, caught, ready, error, stateOf, apply, cycle };
}
