import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import { getMember } from "@/lib/auth";
import CombatHub from "./CombatHub";

export const metadata: Metadata = { title: "Combates" };

export default async function BattlePage({ searchParams }: { searchParams: Promise<{ team?: string; modo?: string }> }) {
  const me = await getMember();
  const { team, modo } = await searchParams;
  return (
    <main className="container">
      <PageHeader group="Jugar" title="Combates">Combates individuales con las reglas reales de Showdown, contra la IA o contra otros miembros del grupo.</PageHeader>
      <CombatHub playerName={me?.display_name || "Entrenador"} initialTeam={team ?? ""} initialTab={modo === "miembros" ? "pvp" : modo === "equipos" ? "teams" : "ai"} />
    </main>
  );
}
