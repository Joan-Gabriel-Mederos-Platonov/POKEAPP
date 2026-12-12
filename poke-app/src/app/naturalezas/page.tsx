import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import NatureTable from "@/components/NatureTable";
import StatCalculator from "../competitivo/StatCalculator";
import { NATURES } from "@/lib/competitive-server";

export const metadata: Metadata = { title: "Naturalezas, EVs e IVs" };

export default function NaturesPage() {
  return (
    <main className="container">
      <PageHeader group="Enciclopedia" title="Naturalezas, EVs e IVs">Qué sube y qué baja cada naturaleza, cómo funcionan los EVs y los IVs, y una calculadora para ver las estadísticas finales.</PageHeader>
      <nav className="jump-nav" aria-label="Ir a">
        <a href="#conceptos" className="chip">Qué son</a>
        <a href="#naturalezas" className="chip">Naturalezas</a>
        <a href="#calculadora" className="chip">Calculadora</a>
      </nav>

      <section id="conceptos" className="block">
        <h2 className="block-title">Qué son</h2>
        <div className="cards cards-sm">
          <div className="panel panel-pad"><h3 style={{ marginTop: 0 }}>Naturaleza</h3><p className="small" style={{ margin: 0 }}>Sube un 10 % una estadística y baja otro 10 % otra (no afecta a los PS). Cinco naturalezas son neutras y no cambian nada.</p></div>
          <div className="panel panel-pad"><h3 style={{ marginTop: 0 }}>IVs (valores individuales)</h3><p className="small" style={{ margin: 0 }}>Genes ocultos de 0 a 31 en cada estadística, fijos para cada Pokémon. Con 31 en todo es «perfecto». Al nivel 100 cada punto de IV da 1 punto de estadística.</p></div>
          <div className="panel panel-pad"><h3 style={{ marginTop: 0 }}>EVs (puntos de esfuerzo)</h3><p className="small" style={{ margin: 0 }}>Se ganan entrenando: máximo 252 por estadística y 510 en total. Cada 4 EVs dan 1 punto más al nivel 100 (a nivel 50, cada 8).</p></div>
        </div>
      </section>

      <section id="naturalezas" className="block">
        <h2 className="block-title">Naturalezas</h2>
        <div className="panel panel-pad"><NatureTable natures={NATURES} /></div>
      </section>

      <section id="calculadora" className="block">
        <h2 className="block-title">Calculadora de estadísticas</h2>
        <div className="panel panel-pad">
          <p className="small muted" style={{ marginTop: 0 }}>Elige un Pokémon, el nivel, la naturaleza y reparte EVs e IVs.</p>
          <StatCalculator natures={NATURES} />
        </div>
        <p className="small" style={{ marginTop: 10 }}><Link href="/competitivo" className="move-link">Guía competitiva, tiers y calculadora de daño →</Link></p>
      </section>
    </main>
  );
}
