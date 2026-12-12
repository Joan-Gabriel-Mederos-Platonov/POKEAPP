import type { Metadata } from "next";
import Link from "next/link";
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
      <p className="small muted" style={{ marginTop: -8 }}><Link href="/ranking" className="move-link">Ranking de combates</Link> · <Link href="/torneos" className="move-link">Torneos entre miembros</Link> · <Link href="/combate/repeticion" className="move-link">Repeticiones</Link></p>
      <CombatHub playerName={me?.display_name || "Entrenador"} initialTeam={team ?? ""} initialTab={modo === "miembros" ? "pvp" : modo === "equipos" ? "teams" : "ai"} />
    </main>
  );
}
