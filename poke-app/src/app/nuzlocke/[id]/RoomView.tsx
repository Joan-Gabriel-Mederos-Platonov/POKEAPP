"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { nuzApi } from "@/lib/client-api";
import { spriteUrl } from "@/lib/pokemon";
import Avatar from "@/components/Avatar";
import PokemonPicker, { pokemonName } from "@/components/PokemonPicker";
import { routesFor } from "@/lib/nuz-routes";
import { CHALLENGE_NAME, LIMITS, PLACE_NAME, PLAYER_STATUS, POLL_MS, type Mon, type Place, type RoomState } from "@/lib/nuzlocke";

const PLACES: Place[] = ["team", "box", "dead"];
const timeAgo = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return new Date(iso).toLocaleDateString("es", { day: "numeric", month: "short" });
};

export default function RoomView({ id }: { id: string }) {
  const router = useRouter();
  const [state, setState] = useState<RoomState | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<Place>("team");
  const busy = useRef(false);

  const load = useCallback(async () => {
    const r = await nuzApi<RoomState>("state", { room_id: id });
    if (r.ok && r.room) { setState(r as unknown as RoomState); setError(""); }
    else setError(r.error ?? "Error del servidor.");
  }, [id]);

  // Actualización en directo: pide el estado cada pocos segundos mientras la pestaña está visible
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden && !busy.current) load(); }, POLL_MS);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [load]);

  async function act(action: string, data: Record<string, unknown> = {}, okMsg = "") {
    busy.current = true;
    const r = await nuzApi(action, { room_id: id, ...data });
    busy.current = false;
    if (!r.ok) { setNotice(r.error ?? "Error del servidor."); return false; }
    setNotice(okMsg);
    await load();
    return true;
  }

  if (!state) return error ? <div className="panel panel-pad"><p className="error" style={{ margin: 0 }}>{error}</p></div> : <p className="muted">Cargando sala…</p>;

  const { room, players, mons, events, me } = state;
  const myPlayer = players.find((p) => p.member_id === me);
  const isOwner = room.owner_id === me;
  const active = room.status === "active";
  const shownId = selected && players.some((p) => p.member_id === selected) ? selected : myPlayer ? me : players[0]?.member_id;
  const shown = players.find((p) => p.member_id === shownId);
  const shownMons = mons.filter((m) => m.member_id === shownId);
  const editable = shownId === me && active;
  const nameOf = (mid: string | null) => players.find((p) => p.member_id === mid)?.profile?.display_name ?? "";

  return (
    <div>
      <section className="panel panel-pad room-head">
        <div style={{ minWidth: 0 }}>
          <div className="label">Sala de Nuzlocke</div>
          <h1 style={{ margin: "6px 0 10px" }}>{room.name}</h1>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span className="pill teal">{CHALLENGE_NAME[room.challenge] ?? room.challenge}</span>
            {room.game && <span className="pill">🎮 {room.game}</span>}
            <span className="pill">{room.lives ? `❤ ${room.lives} vidas por jugador` : "Sin límite de vidas"}</span>
            <span className="pill">{players.length}/{room.max_players} jugadores</span>
            {!active && <span className="pill" style={{ color: "var(--danger)" }}>Sala cerrada</span>}
          </div>
        </div>
        <div className="room-code">
          <span className="small muted">Código para unirse</span>
          <button className="mono" onClick={() => { navigator.clipboard?.writeText(room.code).then(() => setNotice("Código copiado."), () => {}); }} title="Copiar código">{room.code}</button>
        </div>
      </section>

      {notice && <div className="alert" role="status" onClick={() => setNotice("")}>{notice}</div>}

      {!myPlayer && active && (
        <div className="panel panel-pad" style={{ margin: "14px 0", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span>Estás viendo esta sala. ¿Quieres jugar?</span>
          <button className="btn btn-gold" onClick={() => act("join", {}, "¡Ya estás dentro!")}>Unirme a la sala</button>
        </div>
      )}

      <div className="room-layout">
        <div style={{ minWidth: 0 }}>
          <div className="player-grid">
            {players.map((p) => {
              const pm = mons.filter((m) => m.member_id === p.member_id);
              const team = pm.filter((m) => m.place === "team");
              const dead = pm.filter((m) => m.place === "dead").length;
              return (
                <button key={p.member_id} className={`player-card ${p.member_id === shownId ? "active" : ""} ${p.status}`} onClick={() => { setSelected(p.member_id); setTab("team"); }}>
                  <div className="player-top">
                    {p.profile ? <Avatar profile={p.profile} size={38} /> : <div className="avatar avatar-fallback" style={{ width: 38, height: 38 }}>?</div>}
                    <div style={{ minWidth: 0, textAlign: "left" }}>
                      <b className="player-name">{p.profile?.display_name ?? "Jugador"}{p.member_id === room.owner_id ? " 👑" : ""}</b>
                      <span className={`small player-status ${p.status}`}>{PLAYER_STATUS[p.status]}</span>
                    </div>
                  </div>
                  <div className="player-stats small">
                    {room.lives ? <span title="Vidas">{"❤".repeat(Math.min(p.lives ?? 0, 10))}{(p.lives ?? 0) > 10 ? ` ×${p.lives}` : ""}{p.lives === 0 ? "Sin vidas" : ""}</span> : <span title="Muertes">💀 {dead}</span>}
                    <span title="Medallas">🏅 {p.badges}</span>
                  </div>
                  <div className="team-slots">
                    {Array.from({ length: LIMITS.teamSize }, (_, i) => team[i]).map((m, i) => (
                      <span key={m?.id ?? i} className="slot" title={m ? (m.nickname || pokemonName(m.species)) : "Hueco libre"}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {m && <img src={spriteUrl(m.species)} alt="" width={40} height={40} loading="lazy" />}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {shown && (
            <section className="panel panel-pad" style={{ marginTop: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
                <h2 className="section-title" style={{ margin: 0 }}>{shownId === me ? "Tus Pokémon" : `Pokémon de ${shown.profile?.display_name ?? "este jugador"}`}</h2>
                {editable && myPlayer && <PlayerControls badges={myPlayer.badges} status={myPlayer.status} act={act} />}
              </div>
              <NuzStats mons={shownMons} badges={shown.badges} />
              <div className="tabbar">
                {PLACES.map((pl) => (
                  <button key={pl} className={tab === pl ? "active" : ""} onClick={() => setTab(pl)}>
                    {pl === "dead" ? "💀 " : ""}{PLACE_NAME[pl]} <span className="muted mono">{shownMons.filter((m) => m.place === pl).length}</span>
                  </button>
                ))}
              </div>
              {tab === "dead" ? (
                <div className="grave-yard">
                  {shownMons.filter((m) => m.place === "dead").map((m) => <Grave key={m.id} mon={m} editable={editable} act={act} />)}
                </div>
              ) : (
              <div className="mon-grid">
                {shownMons.filter((m) => m.place === tab).map((m) => <MonCard key={m.id} mon={m} editable={editable} act={act} />)}
                {shownMons.filter((m) => m.place === tab).length === 0 && <p className="muted small">Aquí no hay ningún Pokémon todavía.</p>}
              </div>
              )}
              {tab === "dead" && shownMons.filter((m) => m.place === "dead").length === 0 && <p className="muted small">Nadie en el cementerio. ¡Que siga así!</p>}
              <RouteList game={room.game} mons={shownMons} />
              {editable && <AddMon act={act} game={room.game} mons={shownMons} />}
            </section>
          )}
        </div>

        <aside style={{ minWidth: 0 }}>
          <section className="panel panel-pad">
            <h2 className="section-title">Actividad</h2>
            <ul className="feed">
              {events.map((e) => (
                <li key={e.id} className={`feed-${e.kind}`}>
                  <span>{e.text}</span>
                  <small className="muted">{timeAgo(e.created_at)}{e.member_id && !e.text.includes(nameOf(e.member_id)) ? ` · ${nameOf(e.member_id)}` : ""}</small>
                </li>
              ))}
            </ul>
          </section>
          {room.rules && (
            <details className="panel panel-pad" style={{ marginTop: 16 }} open>
              <summary className="section-title" style={{ cursor: "pointer" }}>Reglas</summary>
              <pre className="room-rules">{room.rules}</pre>
            </details>
          )}
          <RoomAdmin isOwner={isOwner} inRoom={Boolean(myPlayer)} room={state.room} players={players.filter((p) => p.member_id !== me).map((p) => ({ id: p.member_id, name: p.profile?.display_name ?? "Jugador" }))}
            act={act} onGone={() => router.push("/nuzlocke")} />
        </aside>
      </div>
    </div>
  );
}

type Act = (action: string, data?: Record<string, unknown>, okMsg?: string) => Promise<boolean>;

function PlayerControls({ badges, status, act }: { badges: number; status: string; act: Act }) {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <span className="small muted">Medallas</span>
      <button className="btn btn-sm" onClick={() => act("player", { badges: Math.max(0, badges - 1) })} aria-label="Quitar medalla">−</button>
      <b className="mono">{badges}</b>
      <button className="btn btn-sm" onClick={() => act("player", { badges: Math.min(LIMITS.maxBadges, badges + 1) })} aria-label="Añadir medalla">+</button>
      {status === "playing"
        ? <button className="btn btn-sm" onClick={() => act("player", { status: "won" }, "¡Enhorabuena!")}>🏆 He ganado</button>
        : <button className="btn btn-sm" onClick={() => act("player", { status: "playing" })}>Volver a jugar</button>}
    </div>
  );
}

function MonCard({ mon, editable, act }: { mon: Mon; editable: boolean; act: Act }) {
  const [edit, setEdit] = useState(false);
  const [dying, setDying] = useState(false);
  const [note, setNote] = useState("");
  const [f, setF] = useState({ nickname: mon.nickname, route: mon.route, level: mon.level ? String(mon.level) : "", species: mon.species as number | null });
  const species = pokemonName(mon.species);

  return (
    <div className={`mon-card ${mon.place}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={spriteUrl(mon.species)} alt="" width={64} height={64} loading="lazy" />
      <div style={{ minWidth: 0, flex: 1 }}>
        <b>{mon.nickname || species}</b>
        <div className="small muted">{mon.nickname ? species : ""}{mon.level ? `${mon.nickname ? " · " : ""}Nv. ${mon.level}` : ""}</div>
        {mon.route && <div className="small muted">📍 {mon.route}</div>}
        {mon.place === "dead" && mon.death_note && <div className="small" style={{ color: "var(--danger)" }}>💀 {mon.death_note}</div>}
        {editable && !edit && !dying && (
          <div className="mon-actions">
            {PLACES.filter((p) => p !== mon.place && p !== "dead").map((p) => <button key={p} className="btn btn-sm" onClick={() => act("update_mon", { id: mon.id, place: p })}>→ {PLACE_NAME[p]}</button>)}
            {mon.place !== "dead" && <button className="btn btn-sm btn-danger" onClick={() => setDying(true)}>💀 Ha caído</button>}
            <button className="btn btn-sm" onClick={() => setEdit(true)}>Editar</button>
          </div>
        )}
        {dying && (
          <form className="mon-edit" onSubmit={async (e) => { e.preventDefault(); if (await act("update_mon", { id: mon.id, place: "dead", death_note: note })) setDying(false); }}>
            <input className="input" placeholder="¿Qué pasó? (opcional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={LIMITS.note} autoFocus />
            <div className="mon-actions"><button className="btn btn-sm btn-danger">Mandar al cementerio</button><button type="button" className="btn btn-sm" onClick={() => setDying(false)}>Cancelar</button></div>
          </form>
        )}
        {edit && (
          <form className="mon-edit" onSubmit={async (e) => { e.preventDefault(); if (await act("update_mon", { id: mon.id, nickname: f.nickname, route: f.route, level: f.level ? Number(f.level) : null, species: f.species ?? mon.species })) setEdit(false); }}>
            <PokemonPicker value={f.species} onChange={(s) => setF({ ...f, species: s })} placeholder="Pokémon (cámbialo si evoluciona)" />
            <div className="form-row">
              <input className="input" placeholder="Mote" value={f.nickname} onChange={(e) => setF({ ...f, nickname: e.target.value })} maxLength={LIMITS.nickname} />
              <input className="input" placeholder="Nivel" type="number" min={1} max={100} value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })} />
            </div>
            <input className="input" placeholder="Ruta o zona" value={f.route} onChange={(e) => setF({ ...f, route: e.target.value })} maxLength={LIMITS.route} />
            <div className="mon-actions">
              <button className="btn btn-sm btn-gold">Guardar</button>
              <button type="button" className="btn btn-sm" onClick={() => setEdit(false)}>Cancelar</button>
              {mon.place === "dead" && <button type="button" className="btn btn-sm" onClick={() => act("update_mon", { id: mon.id, place: "box" })}>Revivir (a la caja)</button>}
              <button type="button" className="btn btn-sm btn-danger" onClick={() => act("delete_mon", { id: mon.id })}>Borrar (fue un error)</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function AddMon({ act, game, mons }: { act: Act; game: string; mons: Mon[] }) {
  const suggestions = routesFor(game);
  const listId = "routes-" + game.length;
  const [species, setSpecies] = useState<number | null>(null);
  const [nickname, setNickname] = useState("");
  const [route, setRoute] = useState("");
  const [level, setLevel] = useState("");
  const [place, setPlace] = useState<Place>("team");
  const [key, setKey] = useState(0);
  return (
    <form className="add-mon" onSubmit={async (e) => {
      e.preventDefault();
      if (!species) return;
      const taken = route.trim() && mons.find((m) => m.route.trim().toLowerCase() === route.trim().toLowerCase());
      if (taken && !window.confirm(`Ya tienes a ${taken.nickname || pokemonName(taken.species)} en «${taken.route}». En un Nuzlocke solo se captura un Pokémon por zona. ¿Apuntarlo igualmente?`)) return;
      const ok = await act("add_mon", { species, nickname, route, level: level ? Number(level) : null, place }, "Captura apuntada.");
      if (ok) { setSpecies(null); setNickname(""); setRoute(""); setLevel(""); setKey((k) => k + 1); }
    }}>
      <h3 style={{ margin: "0 0 10px" }}>Apuntar captura</h3>
      <PokemonPicker key={key} value={species} onChange={setSpecies} placeholder="¿Qué Pokémon has capturado?" />
      <div className="form-row" style={{ marginTop: 8 }}>
        <input className="input" placeholder="Mote" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={LIMITS.nickname} />
        <input className="input" list={suggestions.length ? listId : undefined} placeholder="Ruta o zona (p. ej. Ruta 201)" value={route} onChange={(e) => setRoute(e.target.value)} maxLength={LIMITS.route} />
        <input className="input" placeholder="Nivel" type="number" min={1} max={100} value={level} onChange={(e) => setLevel(e.target.value)} style={{ maxWidth: 110 }} />
      </div>
      {suggestions.length > 0 && <datalist id={listId}>{suggestions.map((r) => <option key={r} value={r} />)}</datalist>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
        <span className="small muted">Va a:</span>
        {PLACES.map((p) => <button type="button" key={p} className={`chip ${place === p ? "active" : ""}`} onClick={() => setPlace(p)}>{PLACE_NAME[p]}</button>)}
        <button className="btn btn-gold" style={{ marginLeft: "auto" }} disabled={!species}>Apuntar</button>
      </div>
    </form>
  );
}

function RoomAdmin({ isOwner, inRoom, room, players, act, onGone }: { isOwner: boolean; inRoom: boolean; room: RoomState["room"]; players: { id: string; name: string }[]; act: Act; onGone: () => void }) {
  const [confirm, setConfirm] = useState("");
  const [rules, setRules] = useState<string | null>(null);
  if (!isOwner && !inRoom) return null;
  if (!isOwner) {
    return (
      <div className="panel panel-pad" style={{ marginTop: 16 }}>
        <button className="btn btn-danger btn-block" onClick={async () => { if (await act("leave")) onGone(); }}>Salir de la sala</button>
        <p className="small muted" style={{ margin: "8px 0 0" }}>Al salir se borran tus Pokémon de esta sala.</p>
      </div>
    );
  }
  return (
    <details className="panel panel-pad" style={{ marginTop: 16 }}>
      <summary className="section-title" style={{ cursor: "pointer" }}>Gestionar sala</summary>
      <div className="form-grid">
        <label>Reglas
          <textarea className="input" rows={6} value={rules ?? room.rules} onChange={(e) => setRules(e.target.value)} maxLength={LIMITS.rules} />
        </label>
        <button className="btn" disabled={rules === null} onClick={async () => { if (await act("room_update", { rules }, "Reglas guardadas.")) setRules(null); }}>Guardar reglas</button>
        {room.status === "active"
          ? <button className="btn" onClick={() => act("room_update", { status: "finished" }, "Sala cerrada.")}>🏁 Cerrar sala (terminar el reto)</button>
          : <button className="btn" onClick={() => act("room_update", { status: "active" }, "Sala reabierta.")}>Reabrir sala</button>}
        {players.length > 0 && (
          <div>
            <span className="small muted">Sacar a un jugador</span>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
              {players.map((p) => <button key={p.id} className="btn btn-sm btn-danger" onClick={() => act("kick", { member_id: p.id }, `${p.name} ya no está en la sala.`)}>{p.name} ✕</button>)}
            </div>
          </div>
        )}
        <label>Para borrar la sala, escribe su nombre
          <input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder={room.name} />
        </label>
        <button className="btn btn-danger" disabled={confirm !== room.name} onClick={async () => { if (await act("delete_room", { confirm })) onGone(); }}>Borrar sala para siempre</button>
      </div>
    </details>
  );
}

function NuzStats({ mons, badges }: { mons: Mon[]; badges: number }) {
  const dead = mons.filter((m) => m.place === "dead").length;
  const alive = mons.length - dead;
  const maxLv = mons.reduce((n, m) => Math.max(n, m.level ?? 0), 0);
  const routes = new Set(mons.map((m) => m.route.trim().toLowerCase()).filter(Boolean)).size;
  const stats: [string, string | number][] = [
    ["Capturas", mons.length], ["Vivos", alive], ["Caídos", dead],
    ["Supervivencia", mons.length ? `${Math.round((alive / mons.length) * 100)} %` : "—"],
    ["Medallas", badges], ["Zonas", routes], ["Nivel máx.", maxLv || "—"],
  ];
  return (
    <div className="nuz-stats" aria-label="Estadísticas de la partida">
      {stats.map(([label, v]) => <div key={label} className="nuz-stat"><b>{v}</b><span>{label}</span></div>)}
    </div>
  );
}

function Grave({ mon, editable, act }: { mon: Mon; editable: boolean; act: Act }) {
  const [open, setOpen] = useState(false);
  if (open) return <div style={{ gridColumn: "1 / -1" }}><MonCard mon={mon} editable={editable} act={act} /><button className="btn btn-sm" onClick={() => setOpen(false)}>Cerrar</button></div>;
  return (
    <div className="grave">
      <div className="rip">D. E. P.</div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={spriteUrl(mon.species)} alt="" width={64} height={64} loading="lazy" />
      <b>{mon.nickname || pokemonName(mon.species)}</b>
      {mon.nickname && <div className="grave-route">{pokemonName(mon.species)}{mon.level ? ` · Nv. ${mon.level}` : ""}</div>}
      {!mon.nickname && mon.level && <div className="grave-route">Nv. {mon.level}</div>}
      {mon.route && <div className="grave-route">📍 {mon.route}</div>}
      {mon.death_note && <div className="grave-note">💀 {mon.death_note}</div>}
      {editable && <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => setOpen(true)}>Editar</button>}
    </div>
  );
}

function RouteList({ game, mons }: { game: string; mons: Mon[] }) {
  const suggestions = routesFor(game);
  const byRoute = new Map(mons.filter((m) => m.route.trim()).map((m) => [m.route.trim().toLowerCase(), m]));
  const known = new Set(suggestions.map((r) => r.toLowerCase()));
  const extra = [...byRoute.values()].filter((m) => !known.has(m.route.trim().toLowerCase())).map((m) => m.route.trim());
  const list = [...suggestions, ...extra];
  if (!list.length) return null;
  const done = list.filter((r) => byRoute.has(r.toLowerCase())).length;
  return (
    <details style={{ marginTop: 16 }}>
      <summary className="section-title" style={{ cursor: "pointer" }}>Rutas de {game || "la partida"} · {done}/{list.length} con captura</summary>
      <ul className="route-list" style={{ marginTop: 10 }}>
        {list.map((r) => {
          const m = byRoute.get(r.toLowerCase());
          return (
            <li key={r} className={m ? (m.place === "dead" ? "dead" : "used") : ""} title={m ? `${m.nickname || pokemonName(m.species)}${m.place === "dead" ? " (caído)" : ""}` : "Sin captura todavía"}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {m ? <img src={spriteUrl(m.species)} alt="" width={28} height={28} loading="lazy" /> : <span style={{ flex: "none", width: 28, textAlign: "center", color: "var(--muted)" }}>·</span>}
              <span>{r}</span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
