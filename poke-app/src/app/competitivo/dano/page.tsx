import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { NATURES } from "@/lib/competitive-server";
import DamageCalc from "./DamageCalc";

export const metadata: Metadata = { title: "Calculadora de daño" };

export default function DamagePage() {
  return (
    <main className="container">
      <PageHeader group="Jugar" title="Calculadora de daño">Calcula cuánto daño hace un movimiento, con objetos, habilidades, clima, campo, pantallas, críticos y Teracristalización. Usa el mismo motor que la calculadora de Smogon, así que los números son los del juego. Puedes cargar Pokémon de tus equipos o importar un set de Showdown.</PageHeader>
      <p className="small" style={{ marginTop: -6 }}><Link href="/competitivo" className="move-link">← Competitivo</Link> · <Link href="/equipos" className="move-link">Mis equipos</Link></p>
      <DamageCalc natures={NATURES} />
    </main>
  );
}
