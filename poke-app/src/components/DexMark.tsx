"use client";
import { useDex } from "@/lib/use-dex";

/** Botones «Visto» / «Capturado» para la ficha de un Pokémon. */
export default function DexMark({ dex }: { dex: number }) {
  const d = useDex();
  const st = d.stateOf(dex);
  return (
    <div className="dexmark" aria-label="Tu Pokédex personal">
      <button className={`chip ${st === "seen" ? "active" : ""}`} disabled={!d.ready} onClick={() => d.apply([dex], st === "seen" ? "none" : "seen")}>👁 Visto</button>
      <button className={`chip ${st === "caught" ? "active" : ""}`} disabled={!d.ready} onClick={() => d.apply([dex], st === "caught" ? "none" : "caught")}>⚪ Capturado</button>
      {d.error && <span className="error small">{d.error}</span>}
    </div>
  );
}
