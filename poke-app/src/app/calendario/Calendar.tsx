"use client";
import { useEffect, useMemo, useState } from "react";
import { calendarApi } from "@/lib/client-api";
import { EVENT_KINDS, EVENT_LIMITS, canaryParts, dayKey, fmtEvent, kindOf, type EventRow } from "@/lib/events";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const WEEK = ["L", "M", "X", "J", "V", "S", "D"];
const blank = { id: "", kind: "quedada", title: "", description: "", date: "", time: "20:00" };

export default function Calendar() {
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const today = canaryParts(new Date().toISOString()).date;
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState("");
  const [form, setForm] = useState<typeof blank | null>(null);

  const load = () => calendarApi<{ events: EventRow[] }>("list").then((r) => { if (r.ok) setEvents(r.events ?? []); else setError(r.error ?? "Error del servidor."); });
  useEffect(() => { load(); }, []);

  const byDay = useMemo(() => {
    const m = new Map<string, EventRow[]>();
    for (const e of events ?? []) { const k = dayKey(e.starts_at); m.set(k, [...(m.get(k) ?? []), e]); }
    return m;
  }, [events]);

  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true); setError("");
    const r = await fn();
    setBusy(false);
    if (!r.ok) { setError(r.error ?? "Error del servidor."); return false; }
    await load();
    return true;
  };

  const [y, mo] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const shift = (d: number) => { const n = new Date(Date.UTC(y, mo - 1 + d, 1)); setMonth(`${n.getUTCFullYear()}-${String(n.getUTCMonth() + 1).padStart(2, "0")}`); setDay(""); };

  const list = (events ?? []).filter((e) => (day ? dayKey(e.starts_at) === day : e.starts_at >= new Date(Date.now() - 3 * 3600_000).toISOString()));

  const submit = async () => {
    if (!form) return;
    if (await run(() => calendarApi("save", form))) setForm(null);
  };

  if (error && !events) return <section className="panel panel-pad"><p style={{ margin: 0 }}>{error}</p></section>;

  return (
    <div className="grid stack-sm" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.4fr)", alignItems: "start" }}>
      <section className="panel panel-pad">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <button type="button" className="btn" aria-label="Mes anterior" onClick={() => shift(-1)}>←</button>
          <b style={{ textTransform: "capitalize" }}>{MONTHS[mo - 1]} {y}</b>
          <button type="button" className="btn" aria-label="Mes siguiente" onClick={() => shift(1)}>→</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, textAlign: "center" }}>
          {WEEK.map((w) => <span key={w} className="small muted">{w}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const k = `${month}-${String(i + 1).padStart(2, "0")}`;
            const n = byDay.get(k)?.length ?? 0;
            return (
              <button key={k} type="button" className={`chip ${day === k ? "active" : ""}`} style={{ padding: "8px 0", borderColor: k === today ? "var(--red-1)" : undefined }} onClick={() => setDay(day === k ? "" : k)} aria-label={`${i + 1} de ${MONTHS[mo - 1]}${n ? `, ${n} evento(s)` : ""}`}>
                {i + 1}{n > 0 && <span aria-hidden style={{ display: "block", fontSize: ".6rem", lineHeight: 1 }}>{"●".repeat(Math.min(n, 3))}</span>}
              </button>
            );
          })}
        </div>
        <button type="button" className="btn btn-gold btn-block" style={{ marginTop: 14 }} onClick={() => setForm({ ...blank, date: day || today })}>+ Crear evento</button>
      </section>

      <div>
        {error && <p className="small" role="status" style={{ color: "var(--danger)" }}>{error}</p>}
        {form && (
          <section className="panel panel-pad" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem" }}>{form.id ? "Editar evento" : "Nuevo evento"}</h2>
            <div className="field"><label htmlFor="ev-title">Título</label><input id="ev-title" className="input" maxLength={EVENT_LIMITS.title} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Torneo OU del sábado" /></div>
            <div className="field"><label htmlFor="ev-kind">Tipo</label>
              <select id="ev-kind" className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{EVENT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.icon} {k.name}</option>)}</select>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field"><label htmlFor="ev-date">Fecha</label><input id="ev-date" type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
              <div className="field"><label htmlFor="ev-time">Hora (Canarias)</label><input id="ev-time" type="time" className="input" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div>
            </div>
            <div className="field"><label htmlFor="ev-desc">Detalles (opcional)</label><textarea id="ev-desc" className="input" rows={3} maxLength={EVENT_LIMITS.description} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn btn-gold" disabled={busy || !form.title.trim() || !form.date} onClick={submit}>Guardar</button>
              <button type="button" className="btn" onClick={() => setForm(null)}>Cancelar</button>
            </div>
          </section>
        )}
        <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem" }}>{day ? `Eventos del ${day.split("-").reverse().join("/")}` : "Próximos eventos"}</h2>
        {!events && <p className="muted small">Cargando el calendario…</p>}
        {events && !list.length && <section className="panel panel-pad"><p className="muted" style={{ margin: 0 }}>{day ? "No hay eventos ese día." : "No hay eventos próximos. ¡Crea el primero!"}</p></section>}
        {list.map((e) => {
          const k = kindOf(e.kind);
          return (
            <section key={e.id} className="panel panel-pad" style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
                <h3 style={{ margin: 0, fontSize: "1.05rem" }}>{k.icon} {e.title}</h3>
                <span className="small muted">{k.name} · {fmtEvent(e.starts_at)}</span>
              </div>
              {e.description && <p className="small" style={{ margin: "8px 0 0", whiteSpace: "pre-wrap" }}>{e.description}</p>}
              <p className="small muted" style={{ margin: "8px 0 0" }}>Creado por {e.creator} · Van ({e.going.length}): {e.going.length ? e.going.join(", ") : "nadie aún"}{e.notGoing ? ` · No van: ${e.notGoing}` : ""}</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                <button type="button" className={`btn ${e.myGoing === true ? "btn-gold" : ""}`} disabled={busy} aria-pressed={e.myGoing === true} onClick={() => run(() => calendarApi("rsvp", { id: e.id, going: e.myGoing === true ? null : true }))}>Voy</button>
                <button type="button" className={`btn ${e.myGoing === false ? "btn-gold" : ""}`} disabled={busy} aria-pressed={e.myGoing === false} onClick={() => run(() => calendarApi("rsvp", { id: e.id, going: e.myGoing === false ? null : false }))}>No voy</button>
                {e.mine && <>
                  <button type="button" className="btn" disabled={busy} onClick={() => { const p = canaryParts(e.starts_at); setForm({ id: e.id, kind: e.kind, title: e.title, description: e.description, ...p }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Editar</button>
                  <button type="button" className="btn btn-danger" disabled={busy} onClick={() => { if (confirm("¿Borrar este evento?")) run(() => calendarApi("delete", { id: e.id })); }}>Borrar</button>
                </>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
