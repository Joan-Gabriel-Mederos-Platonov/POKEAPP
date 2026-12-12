import type { Metadata } from "next";
import { getMember } from "@/lib/auth";
import BattleSetup from "./BattleSetup";

export const metadata: Metadata = { title: "Combate contra la IA" };

export default async function BattlePage({ searchParams }: { searchParams: Promise<{ team?: string }> }) {
  const me = await getMember();
  const { team } = await searchParams;
  return (
    <main className="container">
      <div className="label">Motor de Pokémon Showdown</div>
      <h1 style={{ margin: "6px 0 8px" }}>Combate contra la IA</h1>
      <p className="muted" style={{ marginTop: 0 }}>Combate individual 6 contra 6 con las reglas reales de Showdown. El combate funciona en tu navegador, así que no gasta nada del servidor. Los combates entre miembros llegarán pronto.</p>
      <BattleSetup playerName={me?.display_name || "Entrenador"} initialTeam={team ?? ""} />
    </main>
  );
}
