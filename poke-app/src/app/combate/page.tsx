import type { Metadata } from "next";
import { getMember } from "@/lib/auth";
import CombatHub from "./CombatHub";

export const metadata: Metadata = { title: "Combates" };

export default async function BattlePage({ searchParams }: { searchParams: Promise<{ team?: string; modo?: string }> }) {
  const me = await getMember();
  const { team, modo } = await searchParams;
  return (
    <main className="container">
      <div className="label">Motor de Pokémon Showdown</div>
      <h1 style={{ margin: "6px 0 8px" }}>Combates</h1>
      <p className="muted" style={{ marginTop: 0 }}>Combates individuales con las reglas reales de Showdown, contra la IA o contra otros miembros del grupo.</p>
      <CombatHub playerName={me?.display_name || "Entrenador"} initialTeam={team ?? ""} initialTab={modo === "miembros" ? "pvp" : "ai"} />
    </main>
  );
}
