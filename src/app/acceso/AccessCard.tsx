"use client";
import { useActionState, useState } from "react";
import { setupAdmin, signIn, signUp, type FormState } from "./actions";

type Mode = "inicio" | "login" | "registro" | "admin";

export default function AccessCard({ next, configured }: { next: string; configured: boolean }) {
  const [mode, setMode] = useState<Mode>("inicio");

  return (
    <div className="panel" style={{ width: "100%", maxWidth: 460, padding: "40px 24px 30px", textAlign: "center", borderRadius: 2 }}>
      <div className="label">Poke KBT</div>
      <h1 style={{ margin: "8px 0 10px" }}>{mode === "registro" ? "Crear cuenta" : mode === "admin" ? "Administrador" : "Web privada"}</h1>

      {!configured && (
        <p className="error">La web todavía no está conectada a Supabase. Revisa el archivo README del repositorio.</p>
      )}

      {mode === "inicio" && (
        <>
          <p style={{ margin: "0 0 22px" }}>Esta web es solo para miembros de KBT. Inicia sesión para ver los datos.</p>
          <button className="btn btn-gold btn-block" onClick={() => setMode("login")}>Acceso de miembros</button>
          <button className="btn btn-block" style={{ marginTop: 10 }} onClick={() => setMode("registro")}>Tengo un código de alta</button>
          <details style={{ marginTop: 18 }}>
            <summary className="muted small" style={{ cursor: "pointer" }}>Acceso del administrador</summary>
            <p className="muted small" style={{ margin: "10px 0" }}>
              El administrador entra con su cuenta normal. Si es la primera vez y aún no existe ningún administrador, créalo aquí.
            </p>
            <div className="row">
              <button className="btn" onClick={() => setMode("login")}>Entrar</button>
              <button className="btn" onClick={() => setMode("admin")}>Primera configuración</button>
            </div>
          </details>
        </>
      )}

      {mode === "login" && <LoginForm next={next} />}
      {mode === "registro" && <SignupForm action={signUp} codeLabel="Código de alta" submit="Crear mi cuenta" />}
      {mode === "admin" && <SignupForm action={setupAdmin} codeLabel="Código de administrador (ADMIN_SETUP_CODE)" submit="Crear administrador" />}

      {mode !== "inicio" && (
        <button className="btn-link small" style={{ marginTop: 18 }} onClick={() => setMode("inicio")}>← Volver</button>
      )}
    </div>
  );
}

function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, undefined);
  return (
    <form action={action} style={{ textAlign: "left", marginTop: 18 }}>
      <input type="hidden" name="next" value={next} />
      <div className="field"><label>Usuario</label><input className="input" name="username" autoComplete="username" autoCapitalize="none" required /></div>
      <div className="field"><label>Contraseña</label><input className="input" name="password" type="password" autoComplete="current-password" required /></div>
      {state?.error && <p className="error">{state.error}</p>}
      <button className="btn btn-gold btn-block" disabled={pending}>{pending ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}

function SignupForm({ action: serverAction, codeLabel, submit }: {
  action: (s: FormState, f: FormData) => Promise<FormState>; codeLabel: string; submit: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(serverAction, undefined);
  return (
    <form action={action} style={{ textAlign: "left", marginTop: 18 }}>
      <div className="field"><label>{codeLabel}</label><input className="input" name="code" autoCapitalize="characters" required style={{ textTransform: "uppercase", letterSpacing: ".1em" }} /></div>
      <div className="field"><label>Usuario (para entrar)</label><input className="input" name="username" autoComplete="username" autoCapitalize="none" placeholder="minúsculas, números o _" required /></div>
      <div className="field"><label>Nombre visible</label><input className="input" name="display_name" maxLength={24} placeholder="Cómo te verán los demás" /></div>
      <div className="row">
        <div className="field"><label>Contraseña</label><input className="input" name="password" type="password" autoComplete="new-password" required /></div>
        <div className="field"><label>Repítela</label><input className="input" name="repeat" type="password" autoComplete="new-password" required /></div>
      </div>
      {state?.error && <p className="error">{state.error}</p>}
      <button className="btn btn-gold btn-block" disabled={pending}>{pending ? "Creando…" : submit}</button>
    </form>
  );
}
