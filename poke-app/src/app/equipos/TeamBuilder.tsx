"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import baseStats from "@/data/base-stats.json";
import PokemonPicker, { pokemonName } from "@/components/PokemonPicker";
import TypeBadge from "@/components/TypeBadge";
import { teamsApi } from "@/lib/client-api";
import { EV_MAX, EV_TOTAL, STAT_KEYS, STAT_SHORT, calcStat, type Nature } from "@/lib/competitive";
import { TYPES, TYPE_COLOR, spriteUrl, type TypeId } from "@/lib/pokemon";
import { FORMATS, SD, abilityName, emptySet, exportTeam, formatName, importTeam, itemName, moveName, moveType, teamProblems, type MonSet, type SavedTeam } from "@/lib/teams";

const BASE = baseStats as Record<string, number[]>;
type Draft = { id: string | null; name: string; format: string; sets: MonSet[] };
const newDraft = (): Draft => ({ id: null, name: "Equipo nuevo", format: "gen9ou", sets: [] });
const ITEM_BY_NAME = new Map(Object.entries(SD.items).map(([id, [es]]) => [es.toLowerCase(), id]));
const ITEM_NAMES = Object.values(SD.items).map(([es]) => es).sort((a, b) => a.localeCompare(b, "es"));
const MOVE_BY_NAME = new Map(Object.entries(SD.moves).map(([id, row]) => [row[1].toLowerCase(), id]));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? Math.round(v) : 0));
const TERA: (TypeId | "stellar")[] = [...TYPES.map((t) => t.id), "stellar"];

const inSd = (id: number) => !!SD.species[String(id)];

export default function TeamBuilder({ natures }: { natures: Nature[] }) {
  const [teams, setTeams] = useState<SavedTeam[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [slot, setSlot] = useState(0);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [io, setIo] = useState<"import" | "export" | null>(null);
  const [ioText, setIoText] = useState("");
  const [issues, setIssues] = useState<string[] | null>(null);
  const [pool, setPool] = useState<Record<number, string[]>>({});

  const load = () => teamsApi<{ teams: SavedTeam[] }>("list").then((r) => {
    if (r.ok) {
      setTeams(r.teams ?? []);
      const want = new URLSearchParams(window.location.search).get("id");
      const t = want ? (r.teams ?? []).find((x) => x.id === want) : null;
      if (t) { setDraft({ id: t.id, name: t.name, format: t.format, sets: importTeam(t.data).sets }); setSlot(0); setDirty(false); window.history.replaceState(null, "", "/equipos"); }
    }
    else { setTeams([]); setMsg({ text: r.error ?? "Error del servidor.", bad: true }); }
  });
  useEffect(() => { load(); }, []);

  const set = draft?.sets[slot];
  const species = set?.species ?? 0;
  useEffect(() => {
    if (!species || pool[species]) return;
    teamsApi<{ moves: string[] }>("movepool", { species }).then((r) => { if (r.ok) setPool((p) => ({ ...p, [species]: r.moves ?? [] })); });
  }, [species, pool]);
  const moveOptions = useMemo(() => {
    const ids = species && pool[species]?.length ? pool[species] : Object.keys(SD.moves);
    return [...new Set(ids.map((id) => moveName(id)))].sort((a, b) => a.localeCompare(b, "es"));
  }, [species, pool]);

  const edit = (fn: (d: Draft) => Draft) => { setDraft((d) => (d ? fn(d) : d)); setDirty(true); setIssues(null); };
  const editSet = (patch: Partial<MonSet>) => edit((d) => ({ ...d, sets: d.sets.map((s, i) => (i === slot ? { ...s, ...patch } : s)) }));
  const open = (t: SavedTeam) => { setDraft({ id: t.id, name: t.name, format: t.format, sets: importTeam(t.data).sets }); setSlot(0); setDirty(false); setIssues(null); setMsg(null); };
  const confirmLeave = () => !dirty || window.confirm("Tienes cambios sin guardar. ¿Salir sin guardar?");

  const save = async () => {
    if (!draft) return;
    const lost = draft.sets.filter((s) => s.species && !inSd(s.species));
    if (lost.length) return setMsg({ text: `No se puede guardar: ${lost.map((s) => pokemonName(s.species)).join(", ")} no es válido en el teambuilder. Cámbialo por otro Pokémon.`, bad: true });
    setBusy(true);
    const r = await teamsApi<{ id: string }>("save", { id: draft.id, name: draft.name, format: draft.format, data: exportTeam(draft.sets) });
    setBusy(false);
    if (!r.ok) return setMsg({ text: r.error ?? "Error del servidor.", bad: true });
    setDraft({ ...draft, id: r.id ?? draft.id });
    setDirty(false);
    const bad = teamProblems(draft.sets, (s) => s.nickname || pokemonName(s.species));
    setMsg(bad.length ? { text: `Equipo guardado, pero aún no sirve para combatir: ${bad.slice(0, 3).join(" ")}`, bad: true } : { text: "Equipo guardado." });
    load();
  };
  const remove = async () => {
    if (!draft?.id || !window.confirm(`¿Borrar el equipo "${draft.name}"? No se puede deshacer.`)) return;
    const r = await teamsApi("delete", { id: draft.id });
    if (!r.ok) return setMsg({ text: r.error ?? "Error del servidor.", bad: true });
    setDraft(null); setDirty(false); setMsg({ text: "Equipo borrado." }); load();
  };
  const validate = async () => {
    if (!draft) return;
    setIssues(["Comprobando…"]);
    try {
      const { TeamValidator, Teams } = await import("@pkmn/sim");
      const team = Teams.import(exportTeam(draft.sets));
      const res = team?.length ? TeamValidator.get(draft.format).validateTeam(team) : ["El equipo está vacío."];
      setIssues(res && res.length ? res : []);
    } catch (e) {
      console.error(e);
      setIssues(["No se ha podido comprobar el equipo."]);
    }
  };
  const doImport = () => {
    const { sets, warnings } = importTeam(ioText);
    if (!sets.length) return setMsg({ text: "No se ha encontrado ningún Pokémon en el texto.", bad: true });
    if (draft) edit((d) => ({ ...d, sets })); else { setDraft({ ...newDraft(), name: "Equipo importado", sets }); setDirty(true); }
    setSlot(0); setIo(null); setIoText("");
    setMsg(warnings.length ? { text: `Importado con avisos: ${warnings.join(" ")}`, bad: true } : { text: "Equipo importado. No olvides guardarlo." });
  };

  // ——— Lista de equipos ———
  if (!draft) {
    return (
      <>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
          <button type="button" className="btn btn-gold" onClick={() => { setDraft(newDraft()); setSlot(0); setDirty(false); setMsg(null); }}>+ Nuevo equipo</button>
          <button type="button" className="btn" onClick={() => { setIo("import"); setIoText(""); }}>Importar de Showdown</button>
          <Link href="/combate" className="btn">Combatir contra la IA</Link>
        </div>
        {msg && <p className="small" style={{ color: msg.bad ? "var(--danger)" : "var(--ok)" }}>{msg.text}</p>}
        {io === "import" && <ImportBox text={ioText} setText={setIoText} onCancel={() => setIo(null)} onImport={doImport} />}
        {teams === null ? <p className="muted small">Cargando tus equipos…</p> : teams.length === 0 ? (
          <section className="panel panel-pad"><p className="muted" style={{ margin: 0 }}>Aún no tienes equipos. Crea uno nuevo o importa uno de Showdown.</p></section>
        ) : (
          <div className="pick-grid">
            {teams.map((t) => (
              <button key={t.id} type="button" className="card pick" onClick={() => open(t)}>
                <b>{t.name}</b>
                <span className="small muted">{formatName(t.format)} · {new Date(t.updated_at).toLocaleDateString("es")}</span>
                <span className="pick-sprites">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {importTeam(t.data).sets.map((s, i) => <img loading="lazy" decoding="async" key={i} src={spriteUrl(s.species)} alt="" width={40} height={40} />)}
                </span>
              </button>
            ))}
          </div>
        )}
      </>
    );
  }

  // ——— Editor ———
  const nature = natures.find((n) => n.id === set?.nature) ?? null;
  const base = set ? BASE[String(set.species)] : null;
  const evUsed = set ? set.evs.reduce((a, b) => a + b, 0) : 0;
  const abil = set ? SD.speciesAbilities[String(set.species)] ?? [] : [];

  return (
    <>
      <div className="tb-head">
        <button type="button" className="btn" onClick={() => { if (confirmLeave()) { setDraft(null); setDirty(false); setMsg(null); } }}>← Mis equipos</button>
        <input className="input" value={draft.name} maxLength={60} onChange={(e) => edit((d) => ({ ...d, name: e.target.value }))} aria-label="Nombre del equipo" />
        <select className="input" value={draft.format} onChange={(e) => edit((d) => ({ ...d, format: e.target.value }))} aria-label="Formato">
          {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <button type="button" className="btn btn-gold" onClick={save} disabled={busy}>{busy ? "Guardando…" : dirty ? "Guardar cambios" : "Guardado"}</button>
        <button type="button" className="btn" onClick={validate}>Comprobar si es legal</button>
        <button type="button" className="btn" onClick={() => { setIo("export"); setIoText(exportTeam(draft.sets)); }}>Exportar</button>
        <button type="button" className="btn" onClick={() => { setIo("import"); setIoText(""); }}>Importar</button>
        {draft.id && !dirty && !teamProblems(draft.sets).length && <Link href={`/combate?team=${draft.id}`} className="btn">Combatir con este equipo</Link>}
        {draft.id && <button type="button" className="btn btn-danger" onClick={remove}>Borrar</button>}
      </div>
      {msg && <p className="small" style={{ color: msg.bad ? "var(--danger)" : "var(--ok)" }}>{msg.text}</p>}
      {issues && (
        <div className="card panel-pad small" style={{ marginBottom: 12, borderColor: issues.length ? "var(--danger)" : "var(--ok)" }}>
          {issues.length === 0 ? <b style={{ color: "var(--ok)" }}>✓ El equipo es legal en {formatName(draft.format)}.</b> : (
            <><b>Showdown dice (en inglés):</b><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{issues.map((x, i) => <li key={i}>{x}</li>)}</ul></>
          )}
        </div>
      )}
      {io === "import" && <ImportBox text={ioText} setText={setIoText} onCancel={() => setIo(null)} onImport={doImport} replace />}
      {io === "export" && (
        <div className="card panel-pad" style={{ marginBottom: 12 }}>
          <p className="small muted" style={{ marginTop: 0 }}>Copia este texto y pégalo en Showdown (Teambuilder → Import from text).</p>
          <textarea className="input mono" rows={12} readOnly value={ioText} style={{ width: "100%", fontSize: ".8rem" }} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="button" className="btn btn-gold" onClick={() => { navigator.clipboard?.writeText(ioText); setMsg({ text: "Copiado." }); }}>Copiar</button>
            <button type="button" className="btn" onClick={() => setIo(null)}>Cerrar</button>
          </div>
        </div>
      )}

      <div className="tb-slots">
        {Array.from({ length: 6 }, (_, i) => {
          const s = draft.sets[i];
          return (
            <button key={i} type="button" className={`tb-slot ${i === slot ? "on" : ""}`} disabled={!s && i > draft.sets.length}
              onClick={() => { if (!s) edit((d) => ({ ...d, sets: [...d.sets, emptySet()] })); setSlot(Math.min(i, draft.sets.length)); }}>
              {s?.species ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img loading="lazy" decoding="async" src={spriteUrl(s.species)} alt="" width={56} height={56} />
              ) : <span className="tb-plus">+</span>}
              <span className="small">{s?.species ? s.nickname || pokemonName(s.species) : s ? "Elige" : "Añadir"}</span>
            </button>
          );
        })}
      </div>

      {set && (
        <section className="panel panel-pad tb-editor">
          <div className="tb-grid">
            <label className="tb-wide"><span className="label">Pokémon</span>
              <PokemonPicker key={`${slot}-${draft.id}`} allowed={inSd} value={set.species || null} onChange={(id) => editSet({ species: id ?? 0, ability: SD.speciesAbilities[String(id)]?.[0] ?? "", moves: id === set.species ? set.moves : [] })} />
            </label>
            <label><span className="label">Mote</span><input className="input" value={set.nickname} maxLength={18} onChange={(e) => editSet({ nickname: e.target.value })} placeholder="(opcional)" /></label>
            <label><span className="label">Nivel</span><input className="input" type="number" min={1} max={100} value={set.level} onChange={(e) => editSet({ level: clamp(Number(e.target.value), 1, 100) })} /></label>
            <label><span className="label">Objeto</span>
              <input className="input" list="tb-items" defaultValue={set.item ? itemName(set.item) : ""} key={`it-${slot}-${set.species}`} placeholder="Sin objeto"
                onChange={(e) => { const id = ITEM_BY_NAME.get(e.target.value.trim().toLowerCase()); if (id || !e.target.value.trim()) editSet({ item: id ?? "" }); }} />
            </label>
            <label><span className="label">Habilidad</span>
              <select className="input" value={set.ability} onChange={(e) => editSet({ ability: e.target.value })}>
                {abil.length === 0 && <option value="">—</option>}
                {abil.map((a) => <option key={a} value={a}>{abilityName(a)}</option>)}
              </select>
            </label>
            <label><span className="label">Naturaleza</span>
              <select className="input" value={set.nature} onChange={(e) => editSet({ nature: e.target.value })}>
                {[...natures].sort((a, b) => a.name.localeCompare(b.name, "es")).map((n) => <option key={n.id} value={n.id}>{n.name}{n.up ? ` (+${STAT_SHORT[n.up]}, −${STAT_SHORT[n.down!]})` : ""}</option>)}
              </select>
            </label>
            <label><span className="label">Teratipo</span>
              <select className="input" value={set.tera} onChange={(e) => editSet({ tera: e.target.value as MonSet["tera"] })}>
                <option value="">Su primer tipo</option>
                {TERA.map((t) => <option key={t} value={t}>{t === "stellar" ? "Astral" : TYPES.find((x) => x.id === t)?.name}</option>)}
              </select>
            </label>
            <label><span className="label">Género</span>
              <select className="input" value={set.gender} onChange={(e) => editSet({ gender: e.target.value as MonSet["gender"] })}>
                <option value="">Cualquiera</option><option value="M">Macho</option><option value="F">Hembra</option>
              </select>
            </label>
          </div>
          <datalist id="tb-items">{ITEM_NAMES.map((n) => <option key={n} value={n} />)}</datalist>

          <h3 className="mini-title" style={{ marginTop: 18 }}>Movimientos</h3>
          <datalist id="tb-moves">{moveOptions.map((n) => <option key={n} value={n} />)}</datalist>
          <div className="tb-moves">
            {[0, 1, 2, 3].map((i) => {
              const id = set.moves[i] ?? "";
              const t = id ? moveType(id) : null;
              return (
                <div key={`${slot}-${set.species}-${i}`} className="tb-move" style={{ borderLeftColor: t ? (t === "stellar" ? "#5b8bd6" : TYPE_COLOR[t]) : "var(--border)" }}>
                  <input className="input" list="tb-moves" defaultValue={id ? moveName(id) : ""} placeholder={`Movimiento ${i + 1}`}
                    onChange={(e) => {
                      const v = e.target.value.trim().toLowerCase();
                      const mid = MOVE_BY_NAME.get(v);
                      if (mid || !v) { const moves = [...set.moves]; moves[i] = mid ?? ""; editSet({ moves: moves.filter((m, j) => m || j < 4).slice(0, 4) }); }
                    }} />
                  {t && t !== "stellar" && <TypeBadge type={t} small />}
                </div>
              );
            })}
          </div>
          {species > 0 && pool[species]?.length === 0 && <p className="small muted">No tengo la lista de movimientos de este Pokémon: puedes escribir cualquiera y comprobar si es legal.</p>}

          {base && (
            <>
              <h3 className="mini-title" style={{ marginTop: 18 }}>Estadísticas <span className="muted small" style={{ fontWeight: 500 }}>· EVs {evUsed}/{EV_TOTAL}</span></h3>
              <div style={{ overflowX: "auto" }}>
                <table className="calc-table">
                  <thead><tr><th>Estadística</th><th>Base</th><th>IV</th><th>EV</th><th></th><th>Final</th></tr></thead>
                  <tbody>
                    {STAT_KEYS.map((k, i) => {
                      const mark = nature?.up === k ? "up" : nature?.down === k ? "down" : "";
                      const setEv = (v: number) => { const others = set.evs.reduce((a, b, j) => (j === i ? a : a + b), 0); const evs = [...set.evs]; evs[i] = clamp(v, 0, Math.min(EV_MAX, EV_TOTAL - others)); editSet({ evs }); };
                      return (
                        <tr key={k}>
                          <td className={mark}>{STAT_SHORT[k]}{mark === "up" ? " ▲" : mark === "down" ? " ▼" : ""}</td>
                          <td className="mono">{base[i]}</td>
                          <td><input className="input mini" type="number" min={0} max={31} value={set.ivs[i]} onChange={(e) => { const ivs = [...set.ivs]; ivs[i] = clamp(Number(e.target.value), 0, 31); editSet({ ivs }); }} aria-label={`IV de ${STAT_SHORT[k]}`} /></td>
                          <td><input className="input mini" type="number" min={0} max={EV_MAX} step={4} value={set.evs[i]} onChange={(e) => setEv(Number(e.target.value))} aria-label={`EV de ${STAT_SHORT[k]}`} /></td>
                          <td style={{ minWidth: 120 }}><input type="range" min={0} max={EV_MAX} step={4} value={set.evs[i]} onChange={(e) => setEv(Number(e.target.value))} aria-label={`Barra de EV de ${STAT_SHORT[k]}`} /></td>
                          <td className={`mono calc-final ${mark}`}>{calcStat(k, base[i], set.ivs[i], set.evs[i], set.level, nature)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
            {draft.id && !dirty && set.species > 0 && (
              <>
                <Link href={`/competitivo/dano?team=${draft.id}&slot=${slot}&as=att`} className="btn">Calcular daño como atacante</Link>
                <Link href={`/competitivo/dano?team=${draft.id}&slot=${slot}&as=def`} className="btn">Calcular daño como defensor</Link>
              </>
            )}
            <button type="button" className="btn btn-danger" onClick={() => { edit((d) => ({ ...d, sets: d.sets.filter((_, i) => i !== slot) })); setSlot(Math.max(0, slot - 1)); }}>Quitar del equipo</button>
          </div>
        </section>
      )}
      {!set && <p className="muted small">Pulsa “Añadir” para meter el primer Pokémon.</p>}
    </>
  );
}

function ImportBox({ text, setText, onCancel, onImport, replace }: { text: string; setText: (s: string) => void; onCancel: () => void; onImport: () => void; replace?: boolean }) {
  return (
    <div className="card panel-pad" style={{ marginBottom: 12 }}>
      <p className="small muted" style={{ marginTop: 0 }}>Pega aquí un equipo exportado de Showdown (Teambuilder → Export).{replace ? " Sustituirá a los Pokémon de este equipo." : ""}</p>
      <textarea className="input mono" rows={10} value={text} onChange={(e) => setText(e.target.value)} style={{ width: "100%", fontSize: ".8rem" }} placeholder={"Garchomp @ Rocky Helmet\nAbility: Rough Skin\n- Earthquake\n..."} />
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button type="button" className="btn btn-gold" onClick={onImport}>Importar</button>
        <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  );
}
