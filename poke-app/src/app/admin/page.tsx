// Poke KBT · src/app/admin/page.tsx
// Panel de administración. Su código se descarga solo cuando el administrador abre esta página.
import type { Metadata } from "next";
import AdminLoader from "./AdminLoader";

export const metadata: Metadata = { title: "Panel de administración" };

export default function AdminPage() {
  return (
    <main className="container">
      <AdminLoader />
    </main>
  );
}
