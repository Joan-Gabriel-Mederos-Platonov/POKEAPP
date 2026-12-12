import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import ReplayViewer from "./ReplayViewer";

export const metadata: Metadata = { title: "Repeticiones" };

export default function ReplayPage() {
  return (
    <main className="container">
      <Link href="/combate" className="muted small">← Combates</Link>
      <PageHeader group="Jugar" title="Repeticiones">Vuelve a ver un combate guardado con «Guardar repetición» al terminar uno.</PageHeader>
      <ReplayViewer />
    </main>
  );
}
