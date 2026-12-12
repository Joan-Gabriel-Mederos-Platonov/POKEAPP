"use client";
import { useId, useMemo, useState } from "react";
import index from "@/data/pokedex-index.json";
import type { PokemonIndexEntry } from "@/lib/pokemon";
import { spriteUrl } from "@/lib/pokemon";

const ALL = index as PokemonIndexEntry[];
const BY_ID = new Map(ALL.map((p) => [p.id, p]));
const BY_NAME = new Map(ALL.map((p) => [p.name.toLowerCase(), p]));

export const pokemonName = (id: number | null | undefined) => (id ? BY_ID.get(id)?.name ?? "" : "");

/** Buscador de Pokémon con autocompletado (nombre en español). */
export default function PokemonPicker({ value, onChange, placeholder = "Escribe un Pokémon…", includeForms = true, allowed }: {
  value: number | null; onChange: (id: number | null) => void; placeholder?: string; includeForms?: boolean;
  /** Si se da, solo se ofrecen (y se aceptan) los Pokémon para los que devuelve true. */
  allowed?: (id: number) => boolean;
}) {
  const listId = useId();
  const [text, setText] = useState(pokemonName(value));
  const options = useMemo(() => (includeForms ? ALL : ALL.filter((p) => !p.form)).filter((p) => !allowed || allowed(p.id)), [includeForms, allowed]);

  return (
    <div className="poke-picker" style={{ display: "flex", gap: 8, alignItems: "center", width: "100%", minWidth: 0 }}>
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async" src={spriteUrl(value)} alt="" width={36} height={36} style={{ imageRendering: "pixelated", flex: "none" }} />
      ) : null}
      <input
        className="input"
        style={{ flex: 1, minWidth: 0 }}
        list={listId}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          const match = BY_NAME.get(e.target.value.trim().toLowerCase());
          if (match && (!allowed || allowed(match.id))) onChange(match.id);
          else if (!e.target.value.trim()) onChange(null);
        }}
      />
      <datalist id={listId}>
        {options.map((p) => <option key={p.id} value={p.name} />)}
      </datalist>
    </div>
  );
}
