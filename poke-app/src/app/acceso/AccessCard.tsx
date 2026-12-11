"use client";
// Poke KBT · src/app/acceso/AccessCard.tsx
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ADMIN_KEY, adminApi, memberApi } from "@/lib/client-api";

type Mode = "inicio" | "login" | "codigo" | "admin";

export default function AccessCard({ next, problem }: { next: string; problem: string | null }) {
  const [mode, setMode] = useState<Mode>("inicio");
  const title = mode === "codigo" ? "Activar cuenta" : mode === "admin" ? "Administrador" : "Web privada";

  return (
    <div className="panel" style={{ width: "100%", maxWidth: 460, padding: "40px 24px 30px", textAlign: "center" }}>
      <div className="label">Poke KBT</div>
      <h1 style={{ margin: "8px 0 10px" }}>{title}</h1>
      {problem && <p className="error">{problem}</p>}

      {mode === "inicio" && (
        <>
          <p style={{ margin: "0 0 22px" }}>Esta web es solo para miembros de KBT. Inicia sesión para ver los datos.</p>
          <button className="btn btn-gold btn-block" onClick={() => setMode("login")}>Acceso de miembros</button>
          <button className="btn btn-block" style={{ marginTop: 10 }} onClick={() => setMode("codigo")}>Tengo un código</button>
          <button className="btn-link small" style={{ marginTop: 18 }} onClick={() => setMode("admin")}>▸ Acceso del administrador</button>
        </>
      )}
      {mode === "login" && <LoginForm next={next} onForgot={() => setMode("codigo")} />}
      {mode === "codigo" && <CodeForm next={next} />}
      {mode === "admin" && <AdminForm />}
      {mode !== "inicio" && <button className="btn-link small" style={{ marginTop: 18 }} onClick={() => setMode("inicio")}>← Volver</button>}
    </div>
  );
}

function LoginForm({ next, onForgot }: { next: string; onForgot: () => void }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form style={{ textAlign: "left", marginTop: 18 }} onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setBusy(true); setError("");
      const r = await memberApi("login", { username: f.get("username"), password: f.get("password") });
      setBusy(false);
      if (r.ok) { router.replace(next); router.refresh(); } else setError(r.error ?? "Error.");
    }}>
      <div className="field"><label>Usuario</label><input className="input" name="username" autoComplete="username" autoCapitalize="none" required /></div>
      <div className="field"><label>Contraseña</label><input className="input" name="password" type="password" autoComplete="current-password" required /></div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn-gold btn-block" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      <p className="small muted" style={{ textAlign: "center", marginBottom: 0 }}>
        ¿Primera vez o has olvidado la contraseña? <button type="button" className="btn-link small" onClick={onForgot}>Usa un código</button>
      </p>
    </form>
  );
}

function CodeForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form style={{ textAlign: "left", marginTop: 18 }} onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      if (f.get("password") !== f.get("repeat")) { setError("Las contraseñas no coinciden."); return; }
      setBusy(true); setError("");
      const r = await memberApi("activate", { username: f.get("username"), code: f.get("code"), password: f.get("password") });
      setBusy(false);
      if (r.ok) { router.replace(next); router.refresh(); } else setError(r.error ?? "Error.");
    }}>
      <p className="small muted" style={{ marginTop: 0 }}>Pide al administrador un código. Sirve para entrar la primera vez o para poner una contraseña nueva si la has olvidado.</p>
      <div className="field"><label>Usuario</label><input className="input" name="username" autoComplete="username" autoCapitalize="none" required /></div>
      <div className="field"><label>Código</label><input className="input" name="code" placeholder="ABCD-EF23" autoCapitalize="characters" required style={{ textTransform: "uppercase", letterSpacing: ".15em" }} /></div>
      <div className="row">
        <div className="field"><label>Contraseña nueva</label><input className="input" name="password" type="password" autoComplete="new-password" minLength={6} maxLength={72} required /></div>
        <div className="field"><label>Repítela</label><input className="input" name="repeat" type="password" autoComplete="new-password" required /></div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn-gold btn-block" disabled={busy}>{busy ? "Comprobando…" : "Entrar con el código"}</button>
    </form>
  );
}

function AdminForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form style={{ textAlign: "left", marginTop: 18 }} onSubmit={async (e) => {
      e.preventDefault();
      const pw = String(new FormData(e.currentTarget).get("password") ?? "");
      setBusy(true); setError("");
      const r = await adminApi("check", {}, pw);
      setBusy(false);
      if (r.ok) { sessionStorage.setItem(ADMIN_KEY, pw); router.push("/admin"); } else setError(r.error ?? "Error.");
    }}>
      <div className="field"><label>Contraseña de administrador</label><input className="input" name="password" type="password" autoComplete="current-password" required /></div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn-gold btn-block" disabled={busy}>{busy ? "Comprobando…" : "Entrar al panel"}</button>
      <p className="small muted" style={{ textAlign: "center", marginBottom: 0 }}>Se guarda solo en esta pestaña y se borra al cerrarla.</p>
    </form>
  );
}
