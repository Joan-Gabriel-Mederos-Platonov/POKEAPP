// Poke KBT · src/app/mantenimiento/page.tsx
// Pantalla que ve todo el mundo (menos el administrador) mientras la web está cerrada.
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "En mantenimiento" };

export default function MaintenancePage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20 }}>
      <div className="panel" style={{ width: "100%", maxWidth: 460, padding: "40px 24px 30px", textAlign: "center" }}>
        <div className="label">Poke KBT</div>
        <h1 style={{ margin: "8px 0 10px" }}>En mantenimiento</h1>
        <p style={{ margin: "0 0 22px" }}>Estamos mejorando la web. Vuelve en un rato.</p>
        <Link href="/admin" className="btn-link small">▸ Acceso del administrador</Link>
      </div>
    </main>
  );
}
