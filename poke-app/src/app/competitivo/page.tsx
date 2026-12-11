import type { Metadata } from "next";
import Link from "next/link";
import { TIERS, STAT_SHORT } from "@/lib/competitive";
import { NATURES, tierList } from "@/lib/competitive-server";
import TierBrowser from "./TierBrowser";
import StatCalculator from "./StatCalculator";

export const metadata: Metadata = { title: "Competitivo" };

const FORMATS = [
  { name: "Individual 6 contra 6 (Smogon)", text: "El formato de Pokémon Showdown. Cada jugador lleva 6 Pokémon y saca 1 cada vez. Se juega por tiers (OU, UU…) para que los Pokémon de un nivel parecido compitan entre ellos." },
  { name: "Dobles VGC (oficial)", text: "El formato del Campeonato Mundial de Nintendo. Llevas 6, eliges 4 al ver el equipo rival y sacas 2 a la vez. Todos al nivel 50. Importan mucho Protección, Sorpresa, Viento Afín y Espacio Raro." },
  { name: "Random Battle", text: "Showdown te da un equipo al azar ya preparado. Perfecto para aprender sin montar nada. Los sets que verás en cada ficha del Pokédex salen de aquí." },
];

const BASICS = [
  { title: "IVs: los genes", text: "Cada estadística tiene un valor oculto de 0 a 31. En competitivo casi siempre se quiere 31 en todo (en el juego se consigue con el Entrenamiento Extremo y los Chapas). Excepción: 0 en Ataque para atacantes especiales (menos daño de Juego Sucio y confusión) y 0 en Velocidad para equipos de Espacio Raro." },
  { title: "EVs: el entrenamiento", text: "Puntos que repartes entre las estadísticas: máximo 252 en una y 510 en total. Cada 4 EVs dan 1 punto más al nivel 100. Lo típico es 252 en las dos estadísticas que más importan y 4 en otra (por ejemplo 252 Ataque / 252 Velocidad / 4 PS)." },
  { title: "Naturaleza", text: "Sube un 10 % una estadística y baja un 10 % otra. Se elige la que baja algo que no usas: un atacante físico suele ser Firme (+Ataque, −At. Esp.) o Alegre (+Velocidad, −At. Esp.). Con las Mentas se cambia el efecto sin cambiar de Pokémon." },
  { title: "Teracristalización", text: "Una vez por combate, un Pokémon cambia su tipo al de su Teratipo. Sirve para quitarse una debilidad o para potenciar los ataques de ese tipo. Elegir el Teratipo es parte del set tanto como los movimientos." },
  { title: "Velocidad", text: "Quien es más rápido ataca primero, y eso decide muchísimos combates. Por eso se calculan los EVs para superar a un rival concreto. Usa la calculadora de abajo para comparar." },
  { title: "STAB", text: "Un ataque del mismo tipo que el Pokémon hace un 50 % más de daño. Por eso casi todos los sets llevan al menos un ataque de su tipo." },
];

const ROLES = [
  { name: "Atacante (sweeper)", text: "Pega fuerte y rápido para hacer caer a varios rivales. A menudo usa movimientos de mejora como Danza Espada, Maquinación o Danza Dragón." },
  { name: "Rompemuros (wallbreaker)", text: "Tiene tanto poder que los defensores no pueden aguantarlo. Suele llevar Cinta Elección o Gafas Elección." },
  { name: "Muro (wall)", text: "Aguanta golpes y desgasta: Recuperación, Fuego Fatuo, Tóxico… Hay muros físicos y especiales." },
  { name: "Pivote", text: "Entra, recibe un golpe y sale dejando paso a un compañero con Ida y Vuelta, Voltiocambio o Última Palabra." },
  { name: "Apoyo de campo", text: "Pone trampas (Trampa Rocas, Púas) o las quita (Despejar, Giro Rápido). Las trampas quitan vida cada vez que el rival cambia." },
  { name: "Limpiador (cleaner)", text: "Remata al final con movimientos de prioridad como Velocidad Extrema o Golpe Bajo." },
];

const ITEMS = [
  { name: "Restos", text: "Recupera 1/16 de vida cada turno. El clásico de muros." },
  { name: "Vidasfera", text: "+30 % de daño a cambio de perder un 10 % de vida por ataque." },
  { name: "Cinta / Gafas Elección", text: "+50 % de Ataque o At. Esp., pero solo puedes usar un movimiento hasta que cambies." },
  { name: "Pañuelo Elección", text: "+50 % de Velocidad con el mismo bloqueo." },
  { name: "Chaleco Asalto", text: "+50 % de Def. Esp., pero solo deja usar ataques." },
  { name: "Banda Aguante", text: "Si tiene la vida al máximo, sobrevive a cualquier golpe con 1 PS." },
  { name: "Botas Gruesas", text: "Ignora las trampas como Trampa Rocas. Imprescindible para Pokémon débiles a Roca." },
  { name: "Mineral Evol", text: "+50 % a las defensas de un Pokémon que aún puede evolucionar." },
  { name: "Casco Dentado", text: "Hace daño al rival cuando te golpea con contacto." },
  { name: "Energía Potenciadora", text: "Activa Paleosíntesis o Carga Cuántica sin sol ni campo eléctrico." },
];

const TEAM_STEPS = [
  "Elige uno o dos Pokémon que te gusten y que sean el núcleo del equipo.",
  "Mira a qué son débiles y añade compañeros que resistan esos tipos.",
  "Lleva a alguien que ponga Trampa Rocas y a alguien que quite trampas.",
  "Asegúrate de tener algo rápido o con prioridad para rematar.",
  "Prepara respuesta para las amenazas del tier (mira la lista de tiers) y prueba el equipo en Showdown.",
];

export default function CompetitivePage() {
  const list = tierList();
  return (
    <main className="container">
      <div className="label">Combates en serio</div>
      <h1 style={{ margin: "6px 0 8px" }}>Competitivo</h1>
      <p className="muted" style={{ marginTop: 0 }}>Una guía rápida para empezar en el competitivo, la lista de tiers de Smogon, las naturalezas y una calculadora de estadísticas. En la ficha de cada Pokémon del Pokédex tienes su tier y sets de ejemplo.</p>
      <nav style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "16px 0 26px" }}>
        <a href="#guia" className="chip">Guía</a>
        <a href="#tiers" className="chip">Tiers</a>
        <a href="#naturalezas" className="chip">Naturalezas</a>
        <a href="#calculadora" className="chip active">Calculadora</a>
      </nav>

      <section id="guia" style={{ scrollMarginTop: 80 }}>
        <h2 className="section-title">Formatos</h2>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
          {FORMATS.map((f) => (
            <article key={f.name} className="card panel-pad"><h3 style={{ margin: "0 0 6px" }}>{f.name}</h3><p className="small muted" style={{ margin: 0 }}>{f.text}</p></article>
          ))}
        </div>

        <h2 className="section-title" style={{ marginTop: 26 }}>Lo básico</h2>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
          {BASICS.map((b) => (
            <article key={b.title} className="card panel-pad"><h3 style={{ margin: "0 0 6px" }}>{b.title}</h3><p className="small muted" style={{ margin: 0 }}>{b.text}</p></article>
          ))}
        </div>

        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", alignItems: "start", marginTop: 26 }}>
          <section className="panel panel-pad">
            <h2 className="section-title">Roles del equipo</h2>
            {ROLES.map((r) => <div key={r.name} style={{ marginBottom: 10 }}><b>{r.name}</b><div className="small muted">{r.text}</div></div>)}
          </section>
          <section className="panel panel-pad">
            <h2 className="section-title">Objetos clave</h2>
            {ITEMS.map((i) => <div key={i.name} style={{ marginBottom: 10 }}><b>{i.name}</b><div className="small muted">{i.text}</div></div>)}
            <p className="small" style={{ margin: 0 }}><Link href="/objetos" className="move-link">Ver todos los objetos →</Link></p>
          </section>
          <section className="panel panel-pad">
            <h2 className="section-title">Cómo montar un equipo</h2>
            <ol className="small cond-list">{TEAM_STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
            <p className="small muted" style={{ marginBottom: 0 }}>Consejo: no hace falta empezar desde cero. Copia un equipo de ejemplo, juega con él y cambia una cosa cada vez.</p>
          </section>
        </div>
      </section>

      <section id="tiers" className="panel panel-pad" style={{ marginTop: 28, scrollMarginTop: 80 }}>
        <h2 className="section-title">Tiers de Smogon (9ª generación)</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Smogon coloca a cada Pokémon en el tier según lo que se usa. Un Pokémon puede jugar en su tier y en cualquiera de arriba, pero no en los de abajo. Los tiers cambian con el tiempo.</p>
        <TierBrowser list={list} tiers={TIERS} />
      </section>

      <section id="naturalezas" className="panel panel-pad" style={{ marginTop: 28, scrollMarginTop: 80 }}>
        <h2 className="section-title">Naturalezas</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Cada naturaleza sube una estadística un 10 % y baja otra un 10 %. Las cinco neutras no cambian nada.</p>
        <div style={{ overflowX: "auto" }}>
          <table className="nat-table">
            <thead><tr><th>Naturaleza</th><th>Sube</th><th>Baja</th></tr></thead>
            <tbody>
              {[...NATURES].sort((a, b) => Number(!a.up) - Number(!b.up) || a.name.localeCompare(b.name, "es")).map((n) => (
                <tr key={n.id}>
                  <td><b>{n.name}</b></td>
                  <td style={{ color: n.up ? "var(--ok)" : "var(--muted)" }}>{n.up ? `+ ${STAT_SHORT[n.up]}` : "—"}</td>
                  <td style={{ color: n.down ? "var(--danger)" : "var(--muted)" }}>{n.down ? `− ${STAT_SHORT[n.down]}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="calculadora" className="panel panel-pad" style={{ marginTop: 28, scrollMarginTop: 80 }}>
        <h2 className="section-title">Calculadora de estadísticas</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Elige un Pokémon, el nivel, la naturaleza y reparte EVs e IVs. Verás las estadísticas finales como en el juego.</p>
        <StatCalculator natures={NATURES} />
      </section>
    </main>
  );
}
