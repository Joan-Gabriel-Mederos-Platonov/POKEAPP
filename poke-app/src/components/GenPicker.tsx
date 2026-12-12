"use client";
import { GENS, genLabel } from "@/lib/gens";

/** Selector de generación: «Todas» o solo Pokémon de una generación concreta. */
export default function GenPicker({ value, onChange }: { value: number; onChange: (g: number) => void }) {
  return (
    <div className="chips" role="group" aria-label="Generación">
      <button type="button" className={`chip ${value === 0 ? "active" : ""}`} onClick={() => onChange(0)}>Todas</button>
      {GENS.map((g) => <button key={g} type="button" title={`Solo Pokémon de la ${genLabel(g)}`} className={`chip ${value === g ? "active" : ""}`} onClick={() => onChange(g)}>{g}ª</button>)}
    </div>
  );
}
