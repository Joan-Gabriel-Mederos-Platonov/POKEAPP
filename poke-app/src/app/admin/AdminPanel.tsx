"use client";
// Poke KBT · src/app/admin/AdminPanel.tsx
// Panel del administrador: estado y gestión de miembros (alta, códigos, etiquetas, bajas).
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ADMIN_KEY, adminApi, type ApiResult } from "@/lib/client-api";
import { TAG_COLORS } from "@/lib/profile";
import { Tag } from "@/components/Avatar";

type MemberRow = {
  id: string; username: string; display_name: string; created_at: string; tag_text: string | null; tag_color: string | null;
  has_password: boolean; code_pending: boolean; code_expires: string | null; locked: boolean;
};
type Tab = "estado" | "miembros";
const fmt = (d: string) => new Date(d).toLocaleString("es", { dateStyle: "short", timeStyle: "short" });

export default function AdminPanel() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [tab, setTab] = useState<Tab>("estado");
  const [result, setResult] = useState<ApiResult | null>(null);
  const [code, setCode] = useState<{ code: string; who: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [flags, setFlags] = useState<{ maintenance: boolean; membersOnly: boolean } | null>(null);

  const load = useCallback(async () => {
    const r = await adminApi("members");
    if (r.status === 401 || r.status === 429) { setAuthed(false); setResult(r.status === 429 ? r : null); return; }
    setAuthed(true);
    if (r.ok) setMembers(r.members as MemberRow[]);
    else setResult(r);
    const f = await adminApi("flags");
    if (f.ok) setFlags(f.flags as { maintenance: boolean; membersOnly: boolean });
  }, []);

  useEffect(() => {
    if (!sessionStorage.getItem(ADMIN_KEY)) { setAuthed(false); return; }
    load();
  }, [load]);

  async function run(action: string, data: Record<string, unknown>, who = "") {
    setBusy(true);
    const r = await adminApi(action, data);
    setBusy(false);
    setResult(r);
    setCode(r.ok && typeof r.code === "string" ? { code: r.code, who } : null);
    if (r.ok) load();
    return r;
  }

  if (authed === null) return <p className="muted" role="status">Comprobando…</p>;
  if (!authed) return <AdminLogin onDone={load} blocked={result?.error} />;

  const withPw = members.filter((m) => m.has_password).length;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ color: "var(--text)" }}>Panel de administración</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>Gestiona quién puede entrar en Poke KBT.</p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {flags && (
            <>
              {flags.maintenance ? <span className="pill" style={{ color: "var(--danger)", borderColor: "var(--danger)" }}>Web cerrada</span> : <span className="pill teal">Web abierta</span>}
              <span className="pill">{flags.membersOnly ? "Datos solo para miembros" : "Datos públicos"}</span>
            </>
          )}
          <button className="btn-link small" onClick={async () => { await adminApi("logout"); sessionStorage.removeItem(ADMIN_KEY); setAuthed(false); }}>Salir del panel</button>
        </div>
      </div>
      <hr className="divider" />
      <div className="tabbar">
        <button className={tab === "estado" ? "active" : ""} onClick={() => setTab("estado")}>Estado</button>
        <button className={tab === "miembros" ? "active" : ""} onClick={() => setTab("miembros")}>Miembros</button>
      </div>

      {result && <p className={result.ok ? "success" : "error"} role="status">{result.ok ? result.message : result.error}</p>}
      {code && (
        <div className="panel" style={{ padding: 14, background: "var(--panel-2)", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
          <span className="small muted">Código para {code.who}:</span>
          <code style={{ fontSize: "1.4rem", color: "var(--gold)", letterSpacing: ".15em" }}>{code.code}</code>
          <button className="btn" onClick={() => navigator.clipboard?.writeText(code.code)}>Copiar</button>
          <span className="small muted">Solo se muestra ahora. Entra en la web, pulsa "Tengo un código" y pone su contraseña.</span>
        </div>
      )}

      {tab === "estado" && (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}>
          <div className="card stat-tile"><b>{members.length}</b><span className="muted small">Miembros</span></div>
          <div className="card stat-tile"><b>{withPw}</b><span className="muted small">Con contraseña</span></div>
          <div className="card stat-tile"><b>{members.filter((m) => m.code_pending).length}</b><span className="muted small">Códigos pendientes</span></div>
          <div className="card stat-tile"><b>{members.filter((m) => m.locked).length}</b><span className="muted small">Cuentas bloqueadas</span></div>
          {flags && (
            <section className="panel panel-pad" style={{ gridColumn: "1 / -1" }}>
              <h3 className="section-title">Acceso a la web</h3>
              <div className="row" style={{ flex: "none" }}>
                <button className={`btn ${flags.maintenance ? "btn-gold" : ""}`} style={{ flex: "none" }} disabled={busy} onClick={() => {
                  const closing = !flags.maintenance;
                  if (window.confirm(closing ? "¿Cerrar la web? Solo tú podrás verla hasta que la abras." : "¿Abrir la web de nuevo?")) run("set_flag", { key: "maintenance", value: closing });
                }}>{flags.maintenance ? "Abrir la web" : "Cerrar la web (mantenimiento)"}</button>
                <button className={`btn ${flags.membersOnly ? "btn-gold" : ""}`} style={{ flex: "none" }} disabled={busy} onClick={() => {
                  const next = !flags.membersOnly;
                  if (window.confirm(next ? "¿Activar \"solo miembros\"? Sin sesión no se verá nada." : "¿Desactivar \"solo miembros\"? Cualquiera con el enlace podrá ver la web.")) run("set_flag", { key: "members_only", value: next });
                }}>Datos solo para miembros: {flags.membersOnly ? "activado" : "desactivado"}</button>
              </div>
              <p className="muted small" style={{ marginBottom: 0 }}>
                {flags.maintenance ? "La web está cerrada. Tú la ves con una barra roja arriba; los demás ven \"En mantenimiento\"."
                  : flags.membersOnly ? "La web está abierta. Sin iniciar sesión como miembro no se ve ningún dato."
                  : "La web está abierta a cualquiera con el enlace."} Los cambios tardan hasta 15 segundos en aplicarse.
              </p>
            </section>
          )}
        </div>
      )}

      {tab === "miembros" && (
        <div className="grid">
          <AddMember busy={busy} onAdd={(username, display_name) => run("add_member", { username, display_name }, username)} />
          <section className="panel" style={{ overflowX: "auto" }}>
            <table className="data">
              <thead><tr><th>Miembro</th><th>Usuario</th><th>Estado</th><th>Alta</th><th>Acciones</th></tr></thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id}>
                    <td><b>{m.display_name}</b> <Tag text={m.tag_text} color={m.tag_color} /></td>
                    <td className="muted">{m.username}</td>
                    <td className="small">
                      {m.locked ? <span style={{ color: "var(--danger)" }}>Bloqueada 10 min</span>
                        : m.has_password ? <span style={{ color: "var(--teal)" }}>Con contraseña</span>
                        : <span className="muted">Sin contraseña</span>}
                      {m.code_pending && m.code_expires && <div className="muted">Código hasta {fmt(m.code_expires)}</div>}
                    </td>
                    <td className="small">{fmt(m.created_at)}</td>
                    <td>
                      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                        <button className="btn-link small" disabled={busy} onClick={() => run("gen_code", { id: m.id }, m.username)}>
                          {m.has_password ? "Código para nueva contraseña" : "Nuevo código"}
                        </button>
                        {m.code_pending && <button className="btn-link small" disabled={busy} onClick={() => run("cancel_code", { id: m.id })}>Anular código</button>}
                        {m.locked && <button className="btn-link small" disabled={busy} onClick={() => run("unlock", { id: m.id })}>Desbloquear</button>}
                        <button className="btn-link small" disabled={busy} onClick={() => {
                          const text = window.prompt(`Etiqueta para ${m.display_name} (máx. 6, vacío = quitar):`, m.tag_text ?? "");
                          if (text !== null) run("set_tag", { id: m.id, text, color: m.tag_color ?? TAG_COLORS[0] });
                        }}>Etiqueta</button>
                        <button className="btn-link small" disabled={busy} onClick={() => { if (window.confirm(`¿Borrar la frase, etiqueta y foto de ${m.display_name}?`)) run("clear_profile", { id: m.id }); }}>Borrar perfil</button>
                        <button className="btn-link small" style={{ color: "var(--danger)" }} disabled={busy} onClick={() => { if (window.confirm(`¿Eliminar a ${m.display_name}? No se puede deshacer.`)) run("remove_member", { id: m.id }); }}>Eliminar</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {members.length === 0 && <tr><td colSpan={5} className="muted">Aún no hay miembros. Da de alta al primero arriba.</td></tr>}
              </tbody>
            </table>
          </section>
        </div>
      )}
      <p className="small muted" style={{ marginTop: 24 }}><Link href="/">← Ir a la web</Link> (necesitas tu cuenta de miembro)</p>
    </div>
  );
}

function AddMember({ busy, onAdd }: { busy: boolean; onAdd: (u: string, d: string) => Promise<ApiResult> }) {
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  return (
    <section className="panel panel-pad">
      <h3 className="section-title">Dar de alta un miembro</h3>
      <form className="row" style={{ alignItems: "flex-end" }} onSubmit={async (e) => {
        e.preventDefault();
        const r = await onAdd(username, name);
        if (r.ok) { setUsername(""); setName(""); }
      }}>
        <div className="field"><label>Usuario (para entrar)</label><input className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Ej.: Rusito" required /></div>
        <div className="field"><label>Nombre visible (opcional)</label><input className="input" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><button className="btn btn-gold" disabled={busy}>Crear y generar código</button></div>
      </form>
    </section>
  );
}

function AdminLogin({ onDone, blocked }: { onDone: () => void; blocked?: string }) {
  const [error, setError] = useState(blocked ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <div className="panel" style={{ maxWidth: 420, margin: "40px auto", padding: 24 }}>
      <div className="label">Poke KBT</div>
      <h1 style={{ margin: "6px 0 14px" }}>Administrador</h1>
      <form onSubmit={async (e) => {
        e.preventDefault();
        const pw = String(new FormData(e.currentTarget).get("password") ?? "");
        setBusy(true); setError("");
        const r = await adminApi("check", {}, pw);
        setBusy(false);
        if (r.ok) { sessionStorage.setItem(ADMIN_KEY, pw); onDone(); } else setError(r.error ?? "Error.");
      }}>
        <div className="field"><label>Contraseña de administrador</label><input className="input" name="password" type="password" autoComplete="current-password" required autoFocus /></div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-gold btn-block" disabled={busy}>Entrar al panel</button>
      </form>
    </div>
  );
}
