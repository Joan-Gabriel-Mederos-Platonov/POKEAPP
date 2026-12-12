"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import indexData from "@/data/pokedex-index.json";
import PokemonPicker from "@/components/PokemonPicker";
import { teamsApi } from "@/lib/client-api";
import { runCalc, type Combatant, type FieldInput, type MoveResult } from "@/lib/damage-calc";
import { STAT_SHORT, STAT_KEYS, type Nature } from "@/lib/competitive";
import { TYPES, spriteUrl, type PokemonIndexEntry, type TypeId } from "@/lib/pokemon";
import { SD, emptySet, importTeam, itemName, moveName, type MonSet, type SavedTeam } from "@/lib/teams";
import { pokemonName } from "@/components/PokemonPicker";

const INDEX = new Map((indexData as PokemonIndexEntry[]).map((p) => [p.id, p]));
const inSd = (id: number) => !!SD.species[String(id)];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? Math.round(v) : 0));
const ITEM_BY_NAME = new Map(Object.entries(SD.items).map(([id, [es]]) => [es.toLowerCase(), id]));
const ITEM_NAMES = Object.values(SD.items).map(([es]) => es).sort((a, b) => a.localeCompare(b, "es"));
const ABIL_BY_NAME = new Map(Object.entries(SD.abilities).map(([id, [es]]) => [es.toLowerCase(), id]));
const ABIL_NAMES = Object.values(SD.abilities).map(([es]) => es).sort((a, b) => a.localeCompare(b, "es"));
const MOVE_BY_NAME = new Map(Object.entries(SD.moves).map(([id, row]) => [row[1].toLowerCase(), id]));
const MOVE_NAMES = [...new Set(Object.values(SD.moves).map((r) => r[1]))].sort((a, b) => a.localeCompare(b, "es"));
const BOOST_LABELS = ["Ataque", "Defensa", "At. Esp.", "Def. Esp.", "Velocidad"];
const STATUSES: [Combatant["status"], string][] = [["", "Sano"], ["brn", "Quemado"], ["par", "Paralizado"], ["psn", "Envenenado"], ["tox", "Gravemente envenenado"], ["slp", "Dormido"], ["frz", "Congelado"]];
const WEATHER: [FieldInput["weather"], string][] = [["", "Sin clima"], ["Sun", "Sol"], ["Rain", "Lluvia"], ["Sand", "Tormenta de arena"], ["Snow", "Nieve"], ["Harsh Sunshine", "Sol abrasador"], ["Heavy Rain", "Diluvio"], ["Strong Winds", "Turbulencia"]];
const TERRAIN: [FieldInput["terrain"], string][] = [["", "Sin campo"], ["Electric", "Campo Eléctrico"], ["Grassy", "Campo de Hierba"], ["Misty", "Campo de Niebla"], ["Psychic", "Campo Psíquico"]];

type Side = { set: MonSet; status: Combatant["status"]; boosts: number[]; hpPct: number; abilityOn: boolean; teraOn: boolean };
const mkSide = (set: MonSet): Side => ({ set, status: "", boosts: [0, 0, 0, 0, 0], hpPct: 100, abilityOn: false, teraOn: !!set.tera });
const firstType = (species: number): TypeId => INDEX.get(species)?.types[0] ?? "normal";
const preset = (species: number, patch: Partial<MonSet>): MonSet => ({ ...emptySet(species), ...patch });

function toCombatant(s: Side): Combatant | null {
  const sp = SD.species[String(s.set.species)];
  if (!sp) return null;
  const t = s.set.tera || firstType(s.set.species);
  return {
    species: sp, level: s.set.level, nature: cap(s.set.nature || "serious"), evs: s.set.evs, ivs: s.set.ivs,
    item: s.set.item ? SD.items[s.set.item]?.[1] ?? "" : "", ability: s.set.ability ? SD.abilities[s.set.ability]?.[1] ?? "" : "",
    status: s.status, boosts: s.boosts, tera: s.teraOn ? cap(t) : "", hpPct: s.hpPct, abilityOn: s.abilityOn,
  };
}

const NO_FIELD: FieldInput = { doubles: false, weather: "", terrain: "", gravity: false, reflect: false, lightScreen: false, auroraVeil: false, helpingHand: false, friendGuard: false, tailwind: false, protect: false, crit: false };

function koLabel(r: MoveResult) {
  if (r.status) return "No hace daño directo";
  if (!r.koN) return "No lo derrota";
  const n = r.koN === 1 ? "en 1 golpe" : `en ${r.koN} golpes`;
  if (r.koChance >= 1) return `Lo derrota seguro ${n}`;
  return `${Math.round(r.koChance * 1000) / 10} % de derrotarlo ${n}`;
}

export default function DamageCalc({ natures }: { natures: Nature[] }) {
  const [att, setAtt] = useState<Side>(() => mkSide(preset(445, { nature: "adamant", ability: "roughskin", evs: [0, 252, 0, 0, 4, 252], moves: ["earthquake", "outrage", "swordsdance"] })));
  const [def, setDef] = useState<Side>(() => mkSide(preset(485, { nature: "calm", ability: "flashfire", evs: [252, 0, 0, 0, 252, 4], item: "leftovers", moves: ["magmastorm", "earthpower"] })));
  const [field, setField] = useState<FieldInput>(NO_FIELD);
  const [results, setResults] = useState<MoveResult[]>([]);
  const [error, setError] = useState("");
  const [teams, setTeams] = useState<SavedTeam[] | null>(null);
  const [teamId, setTeamId] = useState("");
  const [slot, setSlot] = useState(0);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [showRolls, setShowRolls] = useState<number | null>(null);

  const team = useMemo(() => teams?.find((t) => t.id === teamId) ?? null, [teams, teamId]);
  const members = useMemo(() => (team ? importTeam(team.data).sets : []), [team]);

  const loadInto = useCallback((who: "att" | "def", set: MonSet) => {
    (who === "att" ? setAtt : setDef)(mkSide(set));
    setResults([]);
  }, []);

  // Equipos guardados y precarga desde /equipos (?team=ID&slot=N&as=att|def)
  useEffect(() => {
    teamsApi<{ teams: SavedTeam[] }>("list").then((r) => {
      const list = r.ok ? r.teams ?? [] : [];
      setTeams(list);
      const q = new URLSearchParams(window.location.search);
      const t = list.find((x) => x.id === q.get("team"));
      if (t) {
        const sets = importTeam(t.data).sets;
        const i = Math.max(0, Math.min(sets.length - 1, Number(q.get("slot")) || 0));
        setTeamId(t.id); setSlot(i);
        if (sets[i]) loadInto(q.get("as") === "def" ? "def" : "att", sets[i]);
        window.history.replaceState(null, "", "/competitivo/dano");
      }
    });
  }, [loadInto]);

  // Cálculo (el motor se descarga solo aquí)
  const a = toCombatant(att), d = toCombatant(def);
  const moveNames = att.set.moves.filter(Boolean).map((m) => SD.moves[m]?.[5] ?? m);
  const key = JSON.stringify([a, d, moveNames, field]);
  useEffect(() => {
    let off = false;
    if (!a || !d) { setResults([]); return; }
    if (!moveNames.length) { setResults([]); setError(""); return; }
    import("@smogon/calc").then((calc) => {
      if (off) return;
      setError("");
      setResults(runCalc(calc, a, d, moveNames, field));
    }).catch(() => { if (!off) setError("No se ha podido cargar el motor de cálculo. Recarga la página."); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const importSet = (who: "att" | "def") => {
    const { sets, warnings } = importTeam(text);
    if (!sets.length) return setMsg({ text: "No he encontrado ningún Pokémon en el texto.", bad: true });
    loadInto(who, sets[0]);
    setMsg(warnings.length ? { text: `Cargado con avisos: ${warnings.join(" ")}`, bad: true } : { text: `Set cargado como ${who === "att" ? "atacante" : "defensor"}.` });
  };
  const swap = () => { setAtt(def); setDef(att); };
  const f = (patch: Partial<FieldInput>) => setField((x) => ({ ...x, ...patch }));
  const chk = (k: keyof FieldInput, label: string) => (
    <label className="dmg-chk"><input type="checkbox" checked={!!field[k]} onChange={(e) => f({ [k]: e.target.checked } as Partial<FieldInput>)} /> {label}</label>
  );

  return (
    <>
      <section className="panel panel-pad dmg-load">
        <h3 className="mini-title" style={{ marginTop: 0 }}>Cargar un Pokémon</h3>
        <div className="dmg-row">
          <select className="input" value={teamId} onChange={(e) => { setTeamId(e.target.value); setSlot(0); }} aria-label="Mis equipos">
            <option value="">{teams === null ? "Cargando tus equipos…" : teams.length ? "Elige uno de mis equipos" : "No tienes equipos guardados"}</option>
            {teams?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select className="input" value={slot} onChange={(e) => setSlot(Number(e.target.value))} disabled={!members.length} aria-label="Pokémon del equipo">
            {members.map((m, i) => <option key={i} value={i}>{m.nickname || pokemonName(m.species) || `Hueco ${i + 1}`}</option>)}
          </select>
          <button type="button" className="btn" disabled={!members[slot]} onClick={() => members[slot] && loadInto("att", members[slot])}>Como atacante</button>
          <button type="button" className="btn" disabled={!members[slot]} onClick={() => members[slot] && loadInto("def", members[slot])}>Como defensor</button>
        </div>
        <details style={{ marginTop: 10 }}>
          <summary className="small">Importar un set en formato Showdown</summary>
          <textarea className="input mono" rows={8} value={text} onChange={(e) => setText(e.target.value)} style={{ width: "100%", fontSize: ".8rem", marginTop: 8 }} placeholder={"Garchomp @ Rocky Helmet\nAbility: Rough Skin\nTera Type: Steel\nEVs: 252 HP / 252 Atk / 4 Spe\nAdamant Nature\n- Earthquake"} />
          <div className="dmg-row" style={{ marginTop: 8 }}>
            <button type="button" className="btn btn-gold" onClick={() => importSet("att")}>Importar como atacante</button>
            <button type="button" className="btn" onClick={() => importSet("def")}>Importar como defensor</button>
          </div>
        </details>
        {msg && <p className="small" style={{ color: msg.bad ? "var(--danger)" : "var(--ok)", marginBottom: 0 }}>{msg.text}</p>}
      </section>

      <div className="dmg-sides">
        <SideEditor title="Atacante" side={att} setSide={setAtt} natures={natures} />
        <SideEditor title="Defensor" side={def} setSide={setDef} natures={natures} />
      </div>
      <div style={{ display: "flex", justifyContent: "center", margin: "10px 0" }}>
        <button type="button" className="btn" onClick={swap}>⇄ Intercambiar atacante y defensor</button>
      </div>

      <section className="panel panel-pad">
        <h3 className="mini-title" style={{ marginTop: 0 }}>Campo de combate</h3>
        <div className="dmg-field">
          <label><span className="label">Clima</span>
            <select className="input" value={field.weather} onChange={(e) => f({ weather: e.target.value as FieldInput["weather"] })}>{WEATHER.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
          <label><span className="label">Campo</span>
            <select className="input" value={field.terrain} onChange={(e) => f({ terrain: e.target.value as FieldInput["terrain"] })}>{TERRAIN.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
          <label><span className="label">Formato</span>
            <select className="input" value={field.doubles ? "d" : "s"} onChange={(e) => f({ doubles: e.target.value === "d" })}><option value="s">Individual</option><option value="d">Dobles</option></select></label>
        </div>
        <div className="dmg-checks">
          {chk("crit", "Golpe crítico")}{chk("reflect", "Reflejo (defensor)")}{chk("lightScreen", "Pantalla de Luz (defensor)")}{chk("auroraVeil", "Velo Aurora (defensor)")}
          {chk("helpingHand", "Refuerzo (atacante)")}{chk("friendGuard", "Compañerismo (defensor, dobles)")}{chk("tailwind", "Viento Afín (atacante)")}{chk("protect", "Defensor protegido")}{chk("gravity", "Gravedad")}
        </div>
      </section>

      <section className="panel panel-pad" style={{ marginTop: 16 }}>
        <h3 className="mini-title" style={{ marginTop: 0 }}>Resultado</h3>
        {error && <p className="small" style={{ color: "var(--danger)" }}>{error}</p>}
        {!a || !d ? <p className="muted small">Elige un atacante y un defensor.</p> : !moveNames.length ? <p className="muted small">Pon al menos un movimiento al atacante.</p> : !results.length && !error ? <p className="muted small">Calculando…</p> : null}
        <div className="dmg-results">
          {results.map((r, i) => (
            <div key={i} className="card dmg-res">
              <div className="dmg-res-head"><b>{moveName(att.set.moves.filter(Boolean)[i])}</b>{r.ok && !r.status && <span className="mono">{r.min}–{r.max} de {r.defenderHp} PS</span>}</div>
              {!r.ok ? <p className="small" style={{ color: "var(--danger)", margin: "6px 0 0" }}>{r.error}</p> : r.status ? <p className="small muted" style={{ margin: "6px 0 0" }}>Este movimiento no hace daño (o el defensor es inmune).</p> : (
                <>
                  <div className="dmg-bar" aria-hidden><i style={{ width: `${Math.min(100, r.minPct)}%` }} /><i className="max" style={{ left: `${Math.min(100, r.minPct)}%`, width: `${Math.max(0, Math.min(100, r.maxPct) - Math.min(100, r.minPct))}%` }} /></div>
                  <div className="dmg-res-pct"><b>{r.minPct} % – {r.maxPct} %</b><span>{koLabel(r)}</span></div>
                  <p className="small muted" style={{ margin: "6px 0 0", wordBreak: "break-word" }}>{r.desc}</p>
                  <button type="button" className="btn dmg-mini" onClick={() => setShowRolls(showRolls === i ? null : i)}>{showRolls === i ? "Ocultar" : "Ver"} las 16 posibilidades</button>
                  {showRolls === i && <p className="mono small" style={{ margin: "6px 0 0" }}>{r.rolls.join(", ")}</p>}
                </>
              )}
            </div>
          ))}
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>Cálculo con el motor de Smogon (@smogon/calc, 9ª generación). Las descripciones salen en inglés, como en Showdown.</p>
      </section>
    </>
  );
}

function SideEditor({ title, side, setSide, natures }: { title: string; side: Side; setSide: (s: Side) => void; natures: Nature[] }) {
  const s = side.set;
  const edit = (patch: Partial<MonSet>) => setSide({ ...side, set: { ...s, ...patch } });
  const nature = natures.find((n) => n.id === s.nature) ?? null;
  const evUsed = s.evs.reduce((x, y) => x + y, 0);
  const abil = SD.speciesAbilities[String(s.species)] ?? [];
  return (
    <section className="panel panel-pad dmg-side">
      <h3 className="mini-title" style={{ marginTop: 0 }}>{title}</h3>
      <div className="dmg-pick">
        {s.species ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={spriteUrl(s.species)} alt="" width={64} height={64} style={{ imageRendering: "pixelated" }} />
        ) : null}
        <PokemonPicker key={`${title}-${s.species}`} allowed={inSd} value={s.species || null}
          onChange={(id) => setSide({ ...side, set: { ...s, species: id ?? 0, ability: SD.speciesAbilities[String(id)]?.[0] ?? "", tera: "" }, teraOn: false })} />
      </div>
      <div className="dmg-grid">
        <label><span className="label">Nivel</span><input className="input" type="number" min={1} max={100} value={s.level} onChange={(e) => edit({ level: clamp(Number(e.target.value), 1, 100) })} /></label>
        <label><span className="label">Naturaleza</span>
          <select className="input" value={s.nature} onChange={(e) => edit({ nature: e.target.value })}>
            {[...natures].sort((x, y) => x.name.localeCompare(y.name, "es")).map((n) => <option key={n.id} value={n.id}>{n.name}{n.up ? ` (+${STAT_SHORT[n.up]}, −${STAT_SHORT[n.down!]})` : ""}</option>)}
          </select></label>
        <label><span className="label">Objeto</span>
          <input className="input" list="dmg-items" key={`it-${s.species}-${s.item}`} defaultValue={s.item ? itemName(s.item) : ""} placeholder="Sin objeto"
            onChange={(e) => { const id = ITEM_BY_NAME.get(e.target.value.trim().toLowerCase()); if (id || !e.target.value.trim()) edit({ item: id ?? "" }); }} /></label>
        <label><span className="label">Habilidad</span>
          <input className="input" list={`dmg-abil-${title}`} key={`ab-${s.species}-${s.ability}`} defaultValue={s.ability ? SD.abilities[s.ability]?.[0] ?? "" : ""} placeholder="Habilidad"
            onChange={(e) => { const id = ABIL_BY_NAME.get(e.target.value.trim().toLowerCase()); if (id) edit({ ability: id }); }} />
          <datalist id={`dmg-abil-${title}`}>{[...new Set([...abil.map((a) => SD.abilities[a]?.[0]).filter(Boolean), ...ABIL_NAMES])].map((n) => <option key={n} value={n} />)}</datalist></label>
        <label><span className="label">Estado</span>
          <select className="input" value={side.status} onChange={(e) => setSide({ ...side, status: e.target.value as Combatant["status"] })}>{STATUSES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <label><span className="label">Vida restante (%)</span><input className="input" type="number" min={1} max={100} value={side.hpPct} onChange={(e) => setSide({ ...side, hpPct: clamp(Number(e.target.value), 1, 100) })} /></label>
        <label><span className="label">Teracristalizado</span>
          <select className="input" value={side.teraOn ? (s.tera || firstType(s.species)) : ""} onChange={(e) => { const v = e.target.value; setSide({ ...side, teraOn: !!v, set: { ...s, tera: (v || s.tera) as MonSet["tera"] } }); }}>
            <option value="">No</option>
            {[...TYPES.map((t) => t.id), "stellar"].map((t) => <option key={t} value={t}>{t === "stellar" ? "Astral" : TYPES.find((x) => x.id === t)?.name}</option>)}
          </select></label>
        <label className="dmg-chk" style={{ alignSelf: "end", paddingBottom: 10 }}><input type="checkbox" checked={side.abilityOn} onChange={(e) => setSide({ ...side, abilityOn: e.target.checked })} /> Habilidad activada (Absorbe Fuego, etc.)</label>
      </div>
      <datalist id="dmg-items">{ITEM_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
      <datalist id="dmg-moves">{MOVE_NAMES.map((n) => <option key={n} value={n} />)}</datalist>

      <h3 className="mini-title">Movimientos</h3>
      <div className="dmg-moves">
        {[0, 1, 2, 3].map((i) => (
          <input key={`${s.species}-${i}-${s.moves[i] ?? ""}`} className="input" list="dmg-moves" defaultValue={s.moves[i] ? moveName(s.moves[i]) : ""} placeholder={`Movimiento ${i + 1}`}
            onChange={(e) => {
              const v = e.target.value.trim().toLowerCase();
              const id = MOVE_BY_NAME.get(v);
              if (id || !v) { const moves = [...s.moves]; moves[i] = id ?? ""; edit({ moves: moves.slice(0, 4) }); }
            }} />
        ))}
      </div>

      <h3 className="mini-title">EVs e IVs <span className="muted small" style={{ fontWeight: 500 }}>· EVs {evUsed}/510</span></h3>
      <div className="dmg-stats">
        {STAT_KEYS.map((k, i) => {
          const mark = nature?.up === k ? "up" : nature?.down === k ? "down" : "";
          return (
            <div key={k} className="dmg-stat">
              <span className={`small ${mark === "up" ? "dmg-up" : mark === "down" ? "dmg-down" : ""}`}>{STAT_SHORT[k]}{mark === "up" ? " ▲" : mark === "down" ? " ▼" : ""}</span>
              <input className="input" type="number" min={0} max={252} step={4} value={s.evs[i]} aria-label={`EV de ${STAT_SHORT[k]}`}
                onChange={(e) => { const others = s.evs.reduce((x, y, j) => (j === i ? x : x + y), 0); const evs = [...s.evs]; evs[i] = clamp(Number(e.target.value), 0, Math.min(252, 510 - others)); edit({ evs }); }} />
              <input className="input" type="number" min={0} max={31} value={s.ivs[i]} aria-label={`IV de ${STAT_SHORT[k]}`}
                onChange={(e) => { const ivs = [...s.ivs]; ivs[i] = clamp(Number(e.target.value), 0, 31); edit({ ivs }); }} />
            </div>
          );
        })}
      </div>
      <p className="small muted" style={{ margin: "4px 0 0" }}>Primera casilla: EVs · segunda: IVs.</p>

      <h3 className="mini-title">Mejoras y bajadas</h3>
      <div className="dmg-boosts">
        {BOOST_LABELS.map((n, i) => (
          <label key={n}><span className="small">{n}</span>
            <select className="input" value={side.boosts[i]} onChange={(e) => { const boosts = [...side.boosts]; boosts[i] = Number(e.target.value); setSide({ ...side, boosts }); }}>
              {Array.from({ length: 13 }, (_, j) => 6 - j).map((v) => <option key={v} value={v}>{v > 0 ? `+${v}` : v}</option>)}
            </select></label>
        ))}
      </div>
    </section>
  );
}
