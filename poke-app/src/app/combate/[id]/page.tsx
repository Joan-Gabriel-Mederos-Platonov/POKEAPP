import type { Metadata } from "next";
import Link from "next/link";
import PvpBattle from "./PvpBattle";

export const metadata: Metadata = { title: "Combate" };

export default async function PvpPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="container">
      <Link href="/combate?modo=miembros" className="muted small">← Combates</Link>
      <PvpBattle id={id} />
    </main>
  );
}
