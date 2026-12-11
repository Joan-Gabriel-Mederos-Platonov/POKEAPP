"use client";
// Poke KBT · src/app/global-error.tsx
// Último recurso si falla hasta el diseño general. Recarga una vez si la web se actualizó.
import { useEffect } from "react";
import { isStaleBuildError, reloadOnce } from "@/lib/reload-once";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
    if (isStaleBuildError(error)) reloadOnce();
  }, [error]);
  return (
    <html lang="es">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0c0b14", color: "#f4f1f8", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <div>
          <h1 style={{ fontSize: "1.6rem" }}>Poke KBT ha fallado</h1>
          <p style={{ color: "#9b96ad" }}>Recarga la página para volver a intentarlo.</p>
          <button onClick={() => window.location.reload()} style={{ border: 0, borderRadius: 999, padding: "11px 22px", fontWeight: 700, color: "#fff", background: "linear-gradient(135deg,#ff6a5c,#d6334a)", cursor: "pointer" }}>Recargar</button>
        </div>
      </body>
    </html>
  );
}
