"use client";
// Poke KBT · src/app/error.tsx
// Pantalla de error. Si el fallo es porque la web se actualizó, recarga una vez sola.
import { useEffect, useState } from "react";
import { isStaleBuildError, reloadOnce } from "@/lib/reload-once";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [reloading, setReloading] = useState(false);
  useEffect(() => {
    console.error(error);
    if (isStaleBuildError(error) && reloadOnce()) setReloading(true);
  }, [error]);

  return (
    <main className="container" style={{ textAlign: "center", paddingTop: 80 }}>
      <div className="label">Algo ha fallado</div>
      <h1 style={{ margin: "10px 0 8px" }}>{reloading ? "Actualizando la web…" : "Ups, esta página ha fallado"}</h1>
      {!reloading && (
        <>
          <p className="muted">Puede que la web se haya actualizado. Prueba a recargar.</p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 16 }}>
            <button className="btn btn-gold" onClick={() => window.location.reload()}>Recargar</button>
            <button className="btn" onClick={reset}>Reintentar</button>
          </div>
        </>
      )}
    </main>
  );
}
