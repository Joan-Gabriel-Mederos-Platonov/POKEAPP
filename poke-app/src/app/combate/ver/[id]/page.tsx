import type { Metadata } from "next";
import Link from "next/link";
import SpectatorBattle from "./SpectatorBattle";

export const metadata: Metadata = { title: "Ver combate" };

export default async function WatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="container">
      <Link href="/combate?modo=miembros" className="muted small">← Combates</Link>
      <SpectatorBattle id={id} />
    </main>
  );
}
