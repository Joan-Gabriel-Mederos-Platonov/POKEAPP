import type { Metadata } from "next";
import Link from "next/link";
import RoomView from "./RoomView";

export const metadata: Metadata = { title: "Sala de Nuzlocke" };

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="container">
      <div style={{ marginBottom: 14 }}><Link href="/nuzlocke" className="muted small">← Salas de Nuzlocke</Link></div>
      <RoomView id={id} />
    </main>
  );
}
