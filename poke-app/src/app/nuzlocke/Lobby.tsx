"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { nuzApi } from "@/lib/client-api";
import { CHALLENGES } from "@/lib/challenges";
import { CHALLENGE_NAME, LIMITS, type RoomSummary } from "@/lib/nuzlocke";

const defaultRules = (id: string) => {
  const c = CHALLENGES.find((x) => x.id === id);
  return c ? c.rules.map((r, i) => `${i + 1}. ${r}`).join("\n") : "";
};

export default function Lobby() {
  const router = useRouter();
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", game: "", challenge: "nuzlocke", lives: "", max_players: "8", rules: defaultRules("nuzlocke") });

  async function load() {
    const r = await nuzApi<{ rooms: RoomSummary[] }>("list");
    if (r.ok) setRooms(r.rooms ?? []); else { setRooms([]); setError(r.error ?? "Error del servidor."); }
  }
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const r = await nuzApi<{ id: string }>("create", { ...form, lives: form.lives ? Number(form.lives) : null, max_players: Number(form.max_players) });
    setBusy(false);
    if (r.ok && r.id) router.push(`/nuzlocke/${r.id}`); else setError(r.error ?? "Error del servidor.");
  }
  async function join(data: Record<string, unknown>) {
    setBusy(true); setError("");
    const r = await nuzApi<{ id: string }>("join", data);
    setBusy(false);
    if (r.ok && r.id) router.push(`/nuzlocke/${r.id}`); else setError(r.error ?? "Error del servidor.");
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const mine = (rooms ?? []).filter((r) => r.mine);
  const open = (rooms ?? []).filter((r) => !r.mine && r.status === "active");
  const done = (rooms ?? []).filter((r) => !r.mine && r.status !== "active");

  return (
    <div className="nuz-lobby">
      <div className="nuz-main">
        {error && <div className="alert error" role="alert">{error}</div>}
        <section className="panel panel-pad">
          <h2 className="section-title">Unirse con código</h2>
          <form onSubmit={(e) => { e.preventDefault(); join({ code }); }} style={{ display: "flex", gap: 8 }}>
            <input className="input mono" style={{ textTransform: "uppercase", letterSpacing: ".2em", maxWidth: 220 }} placeholder="ABC123" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} aria-label="Código de la sala" />
            <button className="btn btn-gold" disabled={busy || code.trim().length < 6}>Unirme</button>
          </form>
        </section>
        <RoomList title="Mis salas" rooms={mine} empty="Todavía no estás en ninguna sala. Crea una o únete a la de alguien." onJoin={join} loading={!rooms} />
        <RoomList title="Salas abiertas del grupo" rooms={open} empty="No hay otras salas abiertas ahora mismo." onJoin={join} loading={!rooms} />
        {done.length > 0 && <RoomList title="Salas terminadas" rooms={done} empty="" onJoin={join} loading={false} />}
      </div>

      <section className="panel panel-pad nuz-create">
        <h2 className="section-title">Crear sala</h2>
        <form onSubmit={create} className="form-grid">
          <label>Nombre de la sala<input className="input" value={form.name} onChange={set("name")} maxLength={LIMITS.name} placeholder="Nuzlocke de los viernes" required /></label>
          <label>Juego<input className="input" value={form.game} onChange={set("game")} maxLength={LIMITS.game} placeholder="Platino, Radical Red…" /></label>
          <div className="form-row">
            <label>Reto
              <select className="input" value={form.challenge} onChange={(e) => setForm({ ...form, challenge: e.target.value, rules: defaultRules(e.target.value) || form.rules })}>
                {Object.entries(CHALLENGE_NAME).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
              </select>
            </label>
            <label>Vidas<input className="input" type="number" min={1} max={LIMITS.maxLives} value={form.lives} onChange={set("lives")} placeholder="Sin límite" /></label>
            <label>Jugadores<input className="input" type="number" min={1} max={LIMITS.maxPlayers} value={form.max_players} onChange={set("max_players")} /></label>
          </div>
          <details className="rules-box">
            <summary>Reglas ({form.rules.split("\n").filter((l) => l.trim()).length} líneas) · tocar para editar</summary>
            <textarea className="input" rows={6} value={form.rules} onChange={set("rules")} maxLength={LIMITS.rules} aria-label="Reglas" />
            <small className="muted">Puedes pegar las que prepares en el <Link href="/retos#generador" className="move-link">generador de reglas</Link>.</small>
          </details>
          <p className="small muted" style={{ margin: 0 }}>Con vidas, cada muerte resta una; a 0 el jugador queda eliminado. En Soul Link, cae también el Pokémon de la misma ruta de los demás.</p>
          <button className="btn btn-gold btn-block" disabled={busy}>{busy ? "Creando…" : "Crear sala"}</button>
        </form>
      </section>
    </div>
  );
}

function RoomList({ title, rooms, empty, onJoin, loading }: { title: string; rooms: RoomSummary[]; empty: string; onJoin: (d: Record<string, unknown>) => void; loading: boolean }) {
  return (
    <section className="panel panel-pad room-section">
      <h2 className="section-title">{title}</h2>
      {loading ? <p className="muted small">Cargando…</p> : rooms.length === 0 ? <p className="muted small">{empty}</p> : (
        <div className="cards-sm">
          {rooms.map((r) => (
            <div key={r.id} className="card room-card">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span className="pill teal">{CHALLENGE_NAME[r.challenge] ?? r.challenge}</span>
                {r.status !== "active" && <span className="pill">Terminada</span>}
              </div>
              <h3 style={{ margin: "10px 0 2px" }}>{r.name}</h3>
              <div className="small muted">{r.game || "Juego sin indicar"} · de {r.owner}</div>
              <div className="small muted mono" style={{ margin: "8px 0 12px" }}>{r.players}/{r.max_players} jugadores{r.lives ? ` · ${r.lives} vidas` : ""}</div>
              {r.mine || r.status !== "active"
                ? <Link href={`/nuzlocke/${r.id}`} className="btn btn-block">Entrar</Link>
                : <button className="btn btn-gold btn-block" onClick={() => onJoin({ room_id: r.id })}>Unirme</button>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
