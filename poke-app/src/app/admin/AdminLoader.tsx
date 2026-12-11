"use client";
// Poke KBT · src/app/admin/AdminLoader.tsx
import dynamic from "next/dynamic";

const AdminPanel = dynamic(() => import("./AdminPanel"), {
  ssr: false,
  loading: () => <p className="muted" role="status">Cargando panel…</p>,
});

export default function AdminLoader() {
  return <AdminPanel />;
}
