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
type Tab = "estado" | "miembros" | "copias" | "salud";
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
        <button className={tab === "copias" ? "active" : ""} onClick={() => setTab("copias")}>Copias</button>
        <button className={tab === "salud" ? "active" : ""} onClick={() => setTab("salud")}>Salud</button>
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

      {tab === "copias" && <Backups busy={busy} run={run} />}
      {tab === "salud" && <HealthTab busy={busy} run={run} />}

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
                        : m.has_password ? <span style={{ color: "var(--ok)" }}>Con contraseña</span>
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
    <div style={{ minHeight: "calc(100dvh - 240px)", display: "grid", placeItems: "center", padding: "20px 0" }}>
    <div className="panel" style={{ width: "100%", maxWidth: 420, padding: 24 }}>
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
    </div>
  );
}

type BackupFile = { name: string; created_at: string; bytes: number };
type BackupInfo = { files: BackupFile[]; last: { name: string; created_at: string; rows: number; bytes: number } | null; keep: number; cron: boolean };
const kb = (b: number) => `${(b / 1024).toFixed(1)} KB`;

function Backups({ busy, run }: { busy: boolean; run: (a: string, d: Record<string, unknown>) => Promise<ApiResult> }) {
  const [info, setInfo] = useState<BackupInfo | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const r = await adminApi("backups");
    if (r.ok) { setInfo(r as unknown as BackupInfo); setError(""); } else setError(r.error ?? "Error del servidor.");
  }, []);
  useEffect(() => { load(); }, [load]);

  async function download(name: string) {
    const r = await adminApi("backup_download", { name });
    if (!r.ok) { setError(r.error ?? "Error del servidor."); return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify(r.data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = name.replace(/\.gz$/, ""); a.click();
    URL.revokeObjectURL(url);
  }

  async function restore(payload: Record<string, unknown>, what: string) {
    const typed = window.prompt(`Vas a restaurar ${what}. Los datos de la copia sustituirán a los actuales (los miembros creados después se quedan).\n\nEscribe RESTAURAR para continuar:`);
    if (typed === null) return;
    await run("backup_restore", { ...payload, confirm: typed.trim() });
    load();
  }

  async function restoreFile(file: File) {
    try {
      const data = JSON.parse(await file.text());
      await restore({ data }, `el archivo "${file.name}"`);
    } catch {
      setError("Ese archivo no es un JSON válido.");
    }
  }

  return (
    <div className="grid">
      <section className="panel panel-pad">
        <h3 className="section-title">Copias de seguridad</h3>
        <p className="muted small" style={{ marginTop: 0 }}>
          Se guarda toda la base de datos (miembros, ajustes y registro) en un archivo comprimido dentro de un cajón privado de Supabase.
          Se conservan las {info?.keep ?? 4} últimas. Las fotos grandes no entran en la copia; la foto pequeña de cada perfil sí.
        </p>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", marginBottom: 16 }}>
          <div className="card stat-tile"><b>{info ? info.files.length : "…"}</b><span className="muted small">Copias guardadas</span></div>
          <div className="card stat-tile"><b style={{ fontSize: "1.05rem" }}>{info?.last?.created_at ? fmt(info.last.created_at) : info?.files[0]?.created_at ? fmt(info.files[0].created_at) : "Nunca"}</b><span className="muted small">Última copia</span></div>
          <div className="card stat-tile"><b style={{ fontSize: "1.05rem" }}>{info ? (info.cron ? "Lista" : "Falta CRON_SECRET") : "…"}</b><span className="muted small">Copia automática</span></div>
        </div>
        <button className="btn btn-gold" disabled={busy} onClick={async () => { await run("backup_now", {}); load(); }}>{busy ? "Haciendo copia…" : "Hacer copia ahora"}</button>
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      <section className="panel" style={{ overflowX: "auto" }}>
        <table className="data">
          <thead><tr><th>Copia</th><th>Fecha</th><th>Tamaño</th><th></th></tr></thead>
          <tbody>
            {info?.files.map((f) => (
              <tr key={f.name}>
                <td className="mono small">{f.name}</td>
                <td className="small">{f.created_at ? fmt(f.created_at) : "—"}</td>
                <td className="small mono">{kb(f.bytes)}</td>
                <td>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                    <button className="btn-link small" onClick={() => download(f.name)}>Descargar</button>
                    <button className="btn-link small" style={{ color: "var(--danger)" }} disabled={busy} onClick={() => restore({ name: f.name }, `la copia ${f.name}`)}>Restaurar</button>
                  </div>
                </td>
              </tr>
            ))}
            {info && info.files.length === 0 && <tr><td colSpan={4} className="muted">Aún no hay copias. Pulsa "Hacer copia ahora".</td></tr>}
          </tbody>
        </table>
      </section>

      <section className="panel panel-pad">
        <h3 className="section-title">Cómo restaurar</h3>
        <ol className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
          <li>Si solo quieres volver atrás, pulsa <b>Restaurar</b> en la copia que quieras y escribe <b>RESTAURAR</b>.</li>
          <li>Si se perdió el proyecto de Supabase: crea uno nuevo, ejecuta los SQL de <code>poke-app/supabase/migrations/</code> en orden, cambia <code>SUPABASE_URL</code> y <code>SUPABASE_SERVICE_ROLE_KEY</code> en Vercel y sube aquí el archivo que descargaste.</li>
          <li>Guarda de vez en cuando una copia descargada en tu ordenador: si Supabase falla, es la única que te queda.</li>
        </ol>
        <label className="btn" style={{ marginTop: 14 }}>
          Restaurar desde un archivo…
          <input type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) restoreFile(f); }} />
        </label>
      </section>
    </div>
  );
}

type Health = {
  rows: Record<string, number | null>;
  db: { bytes: number | null; limit: number };
  storage: { bytes: number | null; limit: number };
  sqlMissing: boolean;
  lastError: { at: string; where: string; message: string; count: number } | null;
  lastBackup: { created_at: string } | null;
  backupAgeDays: number | null;
  crons: Record<"copia" | "avisos", { at: string; ok: boolean; ms: number; summary: string } | null>;
  env: Record<string, boolean>;
  checkedAt: string;
};
const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`;

function Meter({ label, bytes, limit }: { label: string; bytes: number | null; limit: number }) {
  const pct = bytes === null ? 0 : Math.min(100, (bytes / limit) * 100);
  const color = pct > 80 ? "var(--danger)" : pct > 60 ? "var(--yellow)" : "var(--ok)";
  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <span className="muted small">{label}</span>
        <b className="mono">{bytes === null ? "—" : `${mb(bytes)} / ${mb(limit)}`}</b>
      </div>
      <div className="bar" style={{ marginTop: 10 }}><div style={{ width: `${Math.max(pct, bytes ? 1 : 0)}%`, background: color }} /></div>
      <div className="muted small" style={{ marginTop: 6 }}>{bytes === null ? "Falta el SQL de salud" : `${pct.toFixed(1)} % del plan gratis`}</div>
    </div>
  );
}

function HealthTab({ busy, run }: { busy: boolean; run: (a: string, d: Record<string, unknown>) => Promise<ApiResult> }) {
  const [h, setH] = useState<Health | null>(null);
  const [probs, setProbs] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const r = await adminApi("health");
    if (r.ok) { setH(r.health as Health); setProbs(r.problems as Record<string, string>); setError(""); } else setError(r.error ?? "Error del servidor.");
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!h) return <p className="muted">{error || "Cargando…"}</p>;
  const list = Object.values(probs);

  return (
    <div className="grid">
      <section className="panel panel-pad" style={{ borderColor: list.length ? "var(--danger)" : undefined }}>
        <h3 className="section-title">{list.length ? `Hay ${list.length} cosa(s) que mirar` : "Todo en orden"}</h3>
        {list.length ? (
          <ul style={{ margin: 0, paddingLeft: 18 }}>{list.map((t) => <li key={t} className="small">{t.replaceAll("`", "")}</li>)}</ul>
        ) : (
          <p className="muted small" style={{ margin: 0 }}>No hay errores recientes, la base de datos tiene sitio de sobra y las copias están al día.</p>
        )}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
          <button className="btn" onClick={load}>Actualizar</button>
          <button className="btn" disabled={busy || !h.env.DISCORD_WEBHOOK_URL} onClick={() => run("test_alert", {})}>Enviar aviso de prueba</button>
          <button className="btn" disabled={busy || !h.env.DISCORD_WEBHOOK_URL} onClick={async () => { await run("run_alerts", {}); load(); }}>Revisar y avisar ahora</button>
        </div>
        <p className="muted small" style={{ marginBottom: 0 }}>Comprobado el {fmt(h.checkedAt)}.{!h.env.DISCORD_WEBHOOK_URL && " Los avisos a Discord están apagados: falta DISCORD_WEBHOOK_URL (opcional)."}</p>
      </section>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
        <Meter label="Base de datos" bytes={h.db.bytes} limit={h.db.limit} />
        <Meter label="Storage (fotos y copias)" bytes={h.storage.bytes} limit={h.storage.limit} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}>
        <div className="card stat-tile"><b>{h.rows.members ?? "—"}</b><span className="muted small">Filas en members</span></div>
        <div className="card stat-tile"><b>{h.rows.site_flags ?? "—"}</b><span className="muted small">Filas en site_flags</span></div>
        <div className="card stat-tile"><b>{h.rows.meta ?? "—"}</b><span className="muted small">Filas en meta</span></div>
        <div className="card stat-tile"><b style={{ fontSize: "1.05rem" }}>{h.lastBackup ? fmt(h.lastBackup.created_at) : "Nunca"}</b><span className="muted small">Última copia{h.backupAgeDays !== null ? ` (hace ${Math.floor(h.backupAgeDays)} d)` : ""}</span></div>
      </div>

      <section className="panel" style={{ overflowX: "auto" }}>
        <table className="data">
          <thead><tr><th>Tarea automática</th><th>Cada cuánto</th><th>Última vez</th><th>Resultado</th></tr></thead>
          <tbody>
            {([["copia", "Copia de seguridad", "Lunes 04:00"], ["avisos", "Revisión y avisos", "Cada 30 min"]] as const).map(([k, label, every]) => {
              const c = h.crons[k];
              const late = c && Date.now() - new Date(c.at).getTime() > (k === "avisos" ? 3 * 3600_000 : 8 * 86_400_000);
              return (
                <tr key={k}>
                  <td><b>{label}</b><div className="muted small mono">/api/cron/{k}</div></td>
                  <td className="small">{every}</td>
                  <td className="small" style={{ color: late ? "var(--danger)" : undefined }}>{c ? fmt(c.at) : "Nunca"}{late ? " · lleva demasiado sin ejecutarse" : ""}</td>
                  <td className="small" style={{ color: c ? (c.ok ? "var(--ok)" : "var(--danger)") : "var(--muted)" }}>{c ? `${c.ok ? "✓" : "✗"} ${c.summary} · ${(c.ms / 1000).toFixed(1)} s` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="panel panel-pad">
        <h3 className="section-title">Último error del servidor</h3>
        {h.lastError ? (
          <>
            <p style={{ margin: "0 0 6px" }}><b>{h.lastError.where}</b> · <span className="muted small">{fmt(h.lastError.at)}{h.lastError.count > 1 ? ` · se repitió ${h.lastError.count} veces` : ""}</span></p>
            <code className="small" style={{ display: "block", padding: 12, borderRadius: 10, background: "var(--input)", border: "1px solid var(--border)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{h.lastError.message}</code>
            <button className="btn-link small" style={{ marginTop: 10 }} disabled={busy} onClick={async () => { await run("clear_error", {}); load(); }}>Borrar</button>
          </>
        ) : <p className="muted small" style={{ margin: 0 }}>Ninguno registrado.</p>}
      </section>

      <section className="panel panel-pad">
        <h3 className="section-title">Variables en Vercel</h3>
        <p className="muted small" style={{ marginTop: 0 }}>Solo se comprueba si existen; los valores nunca salen del servidor.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {Object.entries(h.env).map(([k, v]) => (
            <span key={k} className="pill mono" style={{ color: v ? "var(--ok)" : "var(--muted)", borderColor: v ? "color-mix(in srgb, var(--ok) 45%, transparent)" : undefined }}>{v ? "✓" : "○"} {k}</span>
          ))}
        </div>
        <p className="muted small" style={{ marginBottom: 0 }}>DISCORD_WEBHOOK_URL y APP_TZ son opcionales.</p>
      </section>
    </div>
  );
}
