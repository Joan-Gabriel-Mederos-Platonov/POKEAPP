"use client";
import { useState, useTransition } from "react";
import type { Profile } from "@/lib/profile";
import Avatar, { Tag } from "@/components/Avatar";
import { generateCode, removeMember, resetPassword, revokeCode, setAdmin, type AdminResult } from "./actions";

export type InviteRow = {
  code: string; note: string | null; created_at: string; expires_at: string | null; used_by: string | null; used_at: string | null; revoked: boolean;
};
type Tab = "estado" | "codigos" | "miembros";
const fmt = (d: string) => new Date(d).toLocaleString("es", { dateStyle: "short", timeStyle: "short" });

function codeStatus(c: InviteRow) {
  if (c.used_by) return { text: "Usado", color: "var(--muted)" };
  if (c.revoked) return { text: "Anulado", color: "var(--danger)" };
  if (c.expires_at && new Date(c.expires_at) < new Date()) return { text: "Caducado", color: "var(--danger)" };
  return { text: "Disponible", color: "var(--teal)" };
}

export default function AdminPanel({ me, members, codes }: { me: string; members: Profile[]; codes: InviteRow[] }) {
  const [tab, setTab] = useState<Tab>("estado");
  const [pending, start] = useTransition();
  const [result, setResult] = useState<AdminResult | null>(null);
  const [note, setNote] = useState("");
  const [days, setDays] = useState(7);
  const run = (fn: () => Promise<AdminResult>) => start(async () => setResult(await fn()));
  const byId = new Map(members.map((m) => [m.id, m]));
  const available = codes.filter((c) => codeStatus(c).text === "Disponible").length;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ color: "var(--text)" }}>Panel de administración</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>Gestiona quién puede entrar en Poke KBT.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <span className="pill teal">Web abierta</span><span className="pill">Datos solo para miembros</span>
        </div>
      </div>
      <hr className="divider" />
      <div className="tabbar">
        {(["estado", "codigos", "miembros"] as Tab[]).map((t) => (
          <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
            {t === "estado" ? "Estado" : t === "codigos" ? "Códigos de alta" : "Miembros"}
          </button>
        ))}
      </div>

      {result && <p className={result.ok ? "success" : "error"}>{result.message}</p>}

      {tab === "estado" && (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}>
          <div className="card stat-tile"><b>{members.length}</b><span className="muted small">Miembros</span></div>
          <div className="card stat-tile"><b>{members.filter((m) => m.is_admin).length}</b><span className="muted small">Administradores</span></div>
          <div className="card stat-tile"><b>{available}</b><span className="muted small">Códigos disponibles</span></div>
          <div className="card stat-tile"><b>{codes.filter((c) => c.used_by).length}</b><span className="muted small">Códigos usados</span></div>
        </div>
      )}

      {tab === "codigos" && (
        <div className="grid">
          <section className="panel panel-pad">
            <h3 className="section-title">Generar código de alta</h3>
            <div className="row" style={{ alignItems: "flex-end" }}>
              <div className="field" style={{ flex: 2 }}><label>Para quién es (opcional)</label><input className="input" value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: Nikpau" /></div>
              <div className="field"><label>Caduca en</label>
                <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
                  <option value={1}>1 día</option><option value={7}>7 días</option><option value={30}>30 días</option><option value={0}>Nunca</option>
                </select>
              </div>
              <div className="field"><button className="btn btn-gold" disabled={pending} onClick={() => run(async () => { const r = await generateCode(note, days); if (r.ok) setNote(""); return r; })}>Generar código</button></div>
            </div>
            {result?.code && (
              <div className="panel" style={{ padding: 14, background: "var(--panel-2)", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <code style={{ fontSize: "1.3rem", color: "var(--gold)", letterSpacing: ".1em" }}>{result.code}</code>
                <button className="btn" onClick={() => navigator.clipboard?.writeText(result.code!)}>Copiar</button>
              </div>
            )}
          </section>
          <section className="panel" style={{ overflowX: "auto" }}>
            <table className="data">
              <thead><tr><th>Código</th><th>Para</th><th>Estado</th><th>Creado</th><th>Caduca</th><th>Usado por</th><th /></tr></thead>
              <tbody>
                {codes.map((c) => {
                  const s = codeStatus(c);
                  return (
                    <tr key={c.code}>
                      <td><code>{c.code}</code></td>
                      <td>{c.note ?? "—"}</td>
                      <td style={{ color: s.color, fontWeight: 600 }}>{s.text}</td>
                      <td className="small">{fmt(c.created_at)}</td>
                      <td className="small">{c.expires_at ? fmt(c.expires_at) : "Nunca"}</td>
                      <td>{c.used_by ? byId.get(c.used_by)?.display_name ?? "—" : "—"}</td>
                      <td>{s.text === "Disponible" && <button className="btn-link small" disabled={pending} onClick={() => run(() => revokeCode(c.code))}>Anular</button>}</td>
                    </tr>
                  );
                })}
                {codes.length === 0 && <tr><td colSpan={7} className="muted">Aún no has generado ningún código.</td></tr>}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {tab === "miembros" && (
        <section className="panel" style={{ overflowX: "auto" }}>
          <table className="data">
            <thead><tr><th>Miembro</th><th>Usuario</th><th>Alta</th><th>Rol</th><th>Acciones</th></tr></thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td><div style={{ display: "flex", alignItems: "center", gap: 10 }}><Avatar profile={m} size={34} /><b>{m.display_name}</b> <Tag text={m.tag_text} color={m.tag_color} /></div></td>
                  <td className="muted">{m.username}</td>
                  <td className="small">{fmt(m.created_at)}</td>
                  <td>{m.is_admin ? <span className="pill teal">Admin</span> : <span className="pill">Miembro</span>}</td>
                  <td style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                    {m.id !== me && <button className="btn-link small" disabled={pending} onClick={() => run(() => setAdmin(m.id, !m.is_admin))}>{m.is_admin ? "Quitar admin" : "Hacer admin"}</button>}
                    <button className="btn-link small" disabled={pending} onClick={() => run(() => resetPassword(m.id))}>Restablecer contraseña</button>
                    {m.id !== me && <button className="btn-link small" style={{ color: "var(--danger)" }} disabled={pending} onClick={() => { if (window.confirm(`¿Eliminar a ${m.display_name}? No se puede deshacer.`)) run(() => removeMember(m.id)); }}>Eliminar</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
