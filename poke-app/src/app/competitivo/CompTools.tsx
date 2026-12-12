"use client";
// Poke KBT · src/app/competitivo/CompTools.tsx
// Herramientas interactivas del competitivo: explorador, comparador, debilidades de equipo, objetos y glosario.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import baseStats from "@/data/base-stats.json";
import index from "@/data/pokedex-index.json";
import PokemonPicker, { pokemonName } from "@/components/PokemonPicker";
import TypeBadge from "@/components/TypeBadge";
import { TYPES, TYPE_NAME, defensiveMultiplier, spriteUrl, type PokemonIndexEntry, type TypeId } from "@/lib/pokemon";
import { STAT_KEYS, STAT_SHORT, type Nature, type StatKey } from "@/lib/competitive";

const BASE = baseStats as Record<string, number[]>;
const BY_ID = new Map((index as PokemonIndexEntry[]).map((p) => [p.id, p]));
const COLORS = ["#e5484d", "#f59e3b", "#f5d547", "#5fd38d", "#5aa9ff", "#c084fc"];
const barColor = (v: number) => (v >= 130 ? COLORS[4] : v >= 100 ? COLORS[3] : v >= 70 ? COLORS[2] : v >= 50 ? COLORS[1] : COLORS[0]);

function Bar({ label, v, max = 255, color }: { label: string; v: number; max?: number; color?: string }) {
  return (
    <div className="comp-bar">
      <span className="lbl">{label}</span><span className="val">{v}</span>
      <span className="track"><span className="fill" style={{ display: "block", width: `${Math.min(100, (v / max) * 100)}%`, background: color ?? barColor(v) }} /></span>
    </div>
  );
}

type SetsData = { tier: string | null; level: number | null; sets: { role: string; moves: { id: number; name: string; type: TypeId }[]; abilities: string[]; tera: string[] }[] };

/** 1. Explorador: elige un Pokémon y mira su tier, estadísticas base, debilidades y sets. */
export function Explorer() {
  const [id, setId] = useState<number | null>(6);
  const [data, setData] = useState<SetsData | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!id) return;
    let live = true;
    setData(null); setErr("");
    fetch(`/api/competitivo?id=${id}`).then((r) => r.json()).then((j) => { if (!live) return; if (j.ok) setData(j); else setErr(j.error ?? "No se pudo cargar."); }).catch(() => live && setErr("No se pudo cargar."));
    return () => { live = false; };
  }, [id]);
  const mon = id ? BY_ID.get(id) : null;
  const base = id ? BASE[String(id)] : null;
  const total = base ? base.reduce((a, b) => a + b, 0) : 0;
  return (
    <div>
      <label><span className="label">Pokémon</span><PokemonPicker value={id} onChange={setId} /></label>
      {mon && base && (
        <div className="comp-two" style={{ marginTop: 16 }}>
          <div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 8, flexWrap: "wrap" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img loading="lazy" decoding="async" src={spriteUrl(mon.id)} alt="" width={72} height={72} style={{ imageRendering: "pixelated" }} />
              <div>
                <Link href={`/pokedex/${mon.id}`} className="move-link"><b style={{ fontSize: "1.1rem" }}>{mon.name}</b></Link>
                <div style={{ display: "flex", gap: 4, marginTop: 4, alignItems: "center" }}>{mon.types.map((t) => <TypeBadge key={t} type={t} small />)}{data?.tier && <span className="pill teal">{data.tier}</span>}</div>
              </div>
            </div>
            {STAT_KEYS.map((k, i) => <Bar key={k} label={STAT_SHORT[k]} v={base[i]} />)}
            <div className="small muted" style={{ marginTop: 6 }}>Total: <b>{total}</b></div>
            <h3 className="mini-head" style={{ marginTop: 16 }}>Daño que recibe</h3>
            <Weak types={mon.types} />
          </div>
          <div>
            <h3 className="mini-head">Sets de ejemplo{data?.level ? ` (nivel ${data.level})` : ""}</h3>
            {err && <p className="small muted">{err}</p>}
            {!data && !err && <p className="small muted">Cargando…</p>}
            {data && data.sets.length === 0 && <p className="small muted">Sin sets de ejemplo: este Pokémon no sale en Random Battle de 9ª generación.</p>}
            {data?.sets.map((s, i) => (
              <article key={i} className="card panel-pad" style={{ marginBottom: 8 }}>
                <b>{s.role}</b>
                <div className="small" style={{ margin: "4px 0", display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {s.moves.map((m) => <Link key={m.name} href={m.id ? `/movimientos/${m.id}` : "#"} className="pill" style={{ textDecoration: "none" }}>{m.name}</Link>)}
                </div>
                <div className="small muted">Habilidad: {s.abilities.join(" o ")}{s.tera.length ? ` · Tera: ${s.tera.map((t) => TYPE_NAME[t as TypeId] ?? t).join(", ")}` : ""}</div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Weak({ types }: { types: TypeId[] }) {
  const rows = TYPES.map((t) => ({ t: t.id, m: defensiveMultiplier(t.id, types) })).filter((r) => r.m !== 1);
  const groups: [string, string, typeof rows][] = [["×4", "w4", rows.filter((r) => r.m === 4)], ["×2", "w2", rows.filter((r) => r.m === 2)], ["×½ / ×¼", "r", rows.filter((r) => r.m > 0 && r.m < 1)], ["×0", "i", rows.filter((r) => r.m === 0)]];
  return (
    <div>
      {groups.filter((g) => g[2].length).map(([lab, cls, list]) => (
        <div key={lab} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginBottom: 5 }}>
          <span className={`mult ${cls}`}>{lab}</span>{list.map((r) => <TypeBadge key={r.t} type={r.t} small />)}
        </div>
      ))}
    </div>
  );
}

/** 2. Comparador de dos Pokémon. */
export function Comparer() {
  const [a, setA] = useState<number | null>(445);
  const [b, setB] = useState<number | null>(6);
  const ba = a ? BASE[String(a)] : null, bb = b ? BASE[String(b)] : null;
  return (
    <div>
      <div className="comp-two">
        <label><span className="label">Pokémon A</span><PokemonPicker value={a} onChange={setA} /></label>
        <label><span className="label">Pokémon B</span><PokemonPicker value={b} onChange={setB} /></label>
      </div>
      {ba && bb ? (
        <div style={{ marginTop: 14 }}>
          {STAT_KEYS.map((k, i) => {
            const d = ba[i] - bb[i];
            return (
              <div key={k} className="comp-two" style={{ gap: 12, alignItems: "center" }}>
                <Bar label={STAT_SHORT[k]} v={ba[i]} color={d >= 0 ? COLORS[3] : COLORS[1]} />
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <div style={{ flex: 1 }}><Bar label="" v={bb[i]} color={d <= 0 ? COLORS[3] : COLORS[1]} /></div>
                  <span className="diff" style={{ fontFamily: "var(--font-mono)", fontSize: ".78rem", color: d === 0 ? "var(--muted)" : d > 0 ? "var(--ok)" : "var(--danger)", width: 42 }}>{d > 0 ? `A+${d}` : d < 0 ? `B+${-d}` : "="}</span>
                </div>
              </div>
            );
          })}
          <p className="small muted" style={{ marginBottom: 0 }}>Total: <b>{ba.reduce((x, y) => x + y, 0)}</b> ({pokemonName(a)}) frente a <b>{bb.reduce((x, y) => x + y, 0)}</b> ({pokemonName(b)}). Verde = quien gana en esa estadística.</p>
        </div>
      ) : <p className="small muted">Elige dos Pokémon para compararlos.</p>}
    </div>
  );
}

/** 3. Debilidades de un equipo de 6. */
export function TeamCoverage() {
  const [team, setTeam] = useState<(number | null)[]>([6, 445, 0, 0, 0, 0].map((n) => n || null));
  const members = team.map((id) => (id ? BY_ID.get(id) ?? null : null));
  const filled = members.filter(Boolean) as PokemonIndexEntry[];
  const rows = TYPES.map((t) => {
    const ms = members.map((m) => (m ? defensiveMultiplier(t.id, m.types) : null));
    const weak = ms.filter((m) => m !== null && m > 1).length;
    const res = ms.filter((m) => m !== null && m < 1).length;
    return { t: t.id, ms, weak, res };
  });
  const risky = rows.filter((r) => r.weak >= 2 && r.weak > r.res);
  const cell = (m: number | null) => m === null ? <span className="mult">·</span> : m === 1 ? <span className="mult">1</span> : <span className={`mult ${m >= 4 ? "w4" : m > 1 ? "w2" : m === 0 ? "i" : "r"}`}>{m === 0 ? "0" : m === 0.5 ? "½" : m === 0.25 ? "¼" : m}</span>;
  return (
    <div>
      <div className="comp-team-slots">
        {team.map((id, i) => <label key={i}><span className="label">Miembro {i + 1}</span><PokemonPicker value={id} onChange={(v) => setTeam((t) => t.map((x, j) => (j === i ? v : x)))} /></label>)}
      </div>
      <p className="small muted">Para llevar un equipo guardado, míralo en el <Link href="/equipos" className="move-link">teambuilder</Link> y pon aquí sus Pokémon.</p>
      {filled.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table className="calc-table">
            <thead><tr><th>Ataque de tipo</th>{members.map((m, i) => <th key={i}>{m ? m.name : "—"}</th>)}<th>Débiles</th><th>Resisten</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.t} style={risky.some((x) => x.t === r.t) ? { background: "rgba(229,72,77,.10)" } : undefined}>
                  <td><TypeBadge type={r.t} small /></td>
                  {r.ms.map((m, i) => <td key={i}>{cell(m)}</td>)}
                  <td><b style={{ color: r.weak >= 3 ? "var(--danger)" : undefined }}>{r.weak}</b></td><td>{r.res}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {filled.length > 0 && (
        <p className="small" style={{ marginBottom: 0 }}>{risky.length === 0 ? "Sin problemas graves: ningún tipo golpea fuerte a dos o más de tus Pokémon sin que los demás lo aguanten." : <>Ojo con: {risky.map((r) => TYPE_NAME[r.t]).join(", ")}. Busca un compañero que resista esos tipos.</>}</p>
      )}
    </div>
  );
}

/** 4. Buscador de objetos y naturalezas. */
export type CompItem = { id: number; name: string; cat: string; text: string };
export function ItemFinder({ items }: { items: CompItem[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const cats = useMemo(() => [...new Set(items.map((i) => i.cat))].sort((a, b) => a.localeCompare(b, "es")), [items]);
  const s = q.trim().toLowerCase();
  const shown = items.filter((i) => (!cat || i.cat === cat) && (!s || i.name.toLowerCase().includes(s) || i.text.toLowerCase().includes(s))).slice(0, 60);
  return (
    <div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <input className="input" style={{ maxWidth: 320 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar objeto o efecto (p. ej. velocidad)…" />
        <select className="input" style={{ maxWidth: 240 }} value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Todas las categorías</option>{cats.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      {shown.length === 0 ? <p className="small muted">Ningún objeto coincide.</p> : (
        <div className="glos-grid">
          {shown.map((i) => <article key={i.id} className="card panel-pad"><b>{i.name}</b> <span className="pill" style={{ marginLeft: 4 }}>{i.cat}</span><div className="small muted" style={{ marginTop: 4 }}>{i.text}</div></article>)}
        </div>
      )}
    </div>
  );
}

export function NatureFilter({ natures }: { natures: Nature[] }) {
  const [up, setUp] = useState<StatKey | "">("");
  const [down, setDown] = useState<StatKey | "">("");
  const list = natures.filter((n) => (!up || n.up === up) && (!down || n.down === down)).sort((a, b) => a.name.localeCompare(b.name, "es"));
  const stats = STAT_KEYS.filter((k) => k !== "hp");
  const sel = (v: string, set: (x: StatKey | "") => void, lab: string) => (
    <label><span className="label">{lab}</span>
      <select className="input" value={v} onChange={(e) => set(e.target.value as StatKey | "")}><option value="">Cualquiera</option>{stats.map((k) => <option key={k} value={k}>{STAT_SHORT[k]}</option>)}</select>
    </label>
  );
  return (
    <div>
      <div className="comp-two" style={{ maxWidth: 520, marginBottom: 12 }}>{sel(up, setUp, "Sube")}{sel(down, setDown, "Baja")}</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {list.length === 0 ? <span className="small muted">No hay ninguna naturaleza con esa combinación (una estadística no puede subir y bajar a la vez).</span> :
          list.map((n) => <span key={n.id} className="chip">{n.name}{n.up ? ` +${STAT_SHORT[n.up]} −${STAT_SHORT[n.down!]}` : " (neutra)"}</span>)}
      </div>
    </div>
  );
}

/** 5. Glosario con búsqueda. Los términos también se usan como «tip» (tooltip) en el texto. */
export const GLOSSARY: [string, string][] = [
  ["OU", "OverUsed: el tier estándar de Smogon y el más jugado."],
  ["Tier", "Nivel de uso en el que Smogon coloca a un Pokémon."],
  ["STAB", "Same Type Attack Bonus: +50 % de daño si el ataque es del tipo del Pokémon."],
  ["EV", "Puntos de esfuerzo (máx. 252 por estadística y 510 en total)."],
  ["IV", "Valor individual oculto de 0 a 31 por estadística."],
  ["Sweeper", "Atacante que barre equipos enteros tras mejorarse."],
  ["Wallbreaker", "Rompemuros: tanto daño que los defensores no lo aguantan."],
  ["Pivote", "Pokémon que entra, desgasta y cambia (Ida y Vuelta, Voltiocambio)."],
  ["Hazards", "Trampas de campo: Trampa Rocas, Púas, Red Viscosa."],
  ["Setup", "Movimiento de mejora (Danza Espada, Maquinación…)."],
  ["Prioridad", "Movimientos que atacan antes sin importar la Velocidad."],
  ["Scout", "Primer turno de prueba para ver qué hace el rival."],
  ["Lead", "Pokémon con el que abres el combate."],
  ["Teratipo", "Tipo al que cambia un Pokémon al teracristalizarse."],
  ["Choice lock", "Con objeto Elección solo puedes usar el mismo movimiento hasta cambiar."],
  ["Speed tie", "Empate de Velocidad: gana uno al azar."],
  ["Ohko / 2HKO", "Que un ataque deje fuera al rival en uno o dos golpes."],
  ["Core", "Dos o tres Pokémon que se cubren las debilidades."],
  ["Stall", "Equipo que gana por desgaste (venenos, trampas, recuperación)."],
  ["Hyper offense", "Equipo agresivo que busca ventaja desde el primer turno."],
];
export function Glossary() {
  const [q, setQ] = useState("");
  const s = q.trim().toLowerCase();
  const list = GLOSSARY.filter(([t, d]) => !s || t.toLowerCase().includes(s) || d.toLowerCase().includes(s));
  return (
    <div>
      <input className="input" style={{ maxWidth: 320, marginBottom: 12 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un término…" />
      <div className="glos-grid">{list.map(([t, d]) => <article key={t} className="card panel-pad"><b>{t}</b><div className="small muted">{d}</div></article>)}</div>
    </div>
  );
}

/** Palabra con tooltip: <Tip t="STAB">…</Tip> */
export function Tip({ t, children }: { t: string; children?: React.ReactNode }) {
  const d = GLOSSARY.find(([k]) => k.toLowerCase() === t.toLowerCase())?.[1];
  return <abbr className="tip" title={d} style={{ textDecoration: "none" }}>{children ?? t}</abbr>;
}
