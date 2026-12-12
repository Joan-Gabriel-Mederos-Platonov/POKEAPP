import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Link from "next/link";
import { TIERS, STAT_SHORT } from "@/lib/competitive";
import { NATURES, tierList } from "@/lib/competitive-server";
import TierBrowser from "./TierBrowser";
import StatCalculator from "./StatCalculator";
import itemsData from "@/data/items.json";
import { Comparer, Explorer, Glossary, ItemFinder, NatureFilter, TeamCoverage, Tip, type CompItem } from "./CompTools";

const ITEM_CATS = new Set(["Objetos equipables", "Potenciadores de tipo", "Potenciadores de combate", "Objetos elección", "Pañuelos", "Gemas", "Mentas", "Tablas", "Teralitos", "Bayas de resistencia", "Bayas de apuro", "Bayas curativas", "Otras bayas", "Objetos perjudiciales", "Megapiedras"]);
const ITEMS_COMP: CompItem[] = (itemsData as CompItem[]).filter((i) => ITEM_CATS.has(i.cat)).map((i) => ({ id: i.id, name: i.name, cat: i.cat, text: i.text }));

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
      <PageHeader group="Jugar" title="Competitivo">Una guía rápida para empezar en el competitivo, la lista de tiers de Smogon, las naturalezas y una calculadora de estadísticas. En la ficha de cada Pokémon del Pokédex tienes su tier y sets de ejemplo.</PageHeader>
      <nav className="jump-nav" aria-label="Ir a">
        <a href="#guia" className="chip">Guía</a>
        <a href="#tiers" className="chip">Tiers</a>
        <a href="#naturalezas" className="chip">Naturalezas</a>
        <a href="#explorador" className="chip">Explorador</a>
        <a href="#comparador" className="chip">Comparador</a>
        <a href="#equipo" className="chip">Tu equipo</a>
        <a href="#calculadora" className="chip">Calculadora</a>
        <Link href="/competitivo/dano" className="chip">Calculadora de daño</Link>
        <a href="#objetos" className="chip">Objetos</a>
        <a href="#glosario" className="chip">Glosario</a>
      </nav>

      <section id="guia" className="block">
        <h2 className="block-title">Guía para empezar</h2>
        <h3 className="mini-head">Formatos</h3>
        <div className="cards">
          {FORMATS.map((f) => (
            <article key={f.name} className="card panel-pad"><h3 style={{ margin: "0 0 6px" }}>{f.name}</h3><p className="small muted" style={{ margin: 0 }}>{f.text}</p></article>
          ))}
        </div>

        <h3 className="mini-head" style={{ marginTop: 26 }}>Lo básico</h3>
        <div className="cards">
          {BASICS.map((b) => (
            <article key={b.title} className="card panel-pad"><h3 style={{ margin: "0 0 6px" }}>{b.title}</h3><p className="small muted" style={{ margin: 0 }}>{b.text}</p></article>
          ))}
        </div>

        <div className="cards cards-3" style={{ marginTop: 18 }}>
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

      <section id="tiers" className="block">
        <h2 className="block-title">Tiers de Smogon (9ª generación)</h2>
        <div className="panel panel-pad">
        <p className="small muted" style={{ marginTop: 0 }}>Smogon coloca a cada Pokémon en el tier según lo que se usa. Un Pokémon puede jugar en su tier y en cualquiera de arriba, pero no en los de abajo. Los tiers cambian con el tiempo.</p>
        <TierBrowser list={list} tiers={TIERS} />
        </div>
      </section>

      <section id="naturalezas" className="block">
        <h2 className="block-title">Naturalezas</h2>
        <div className="panel panel-pad">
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
        </div>
      </section>

      <section id="explorador" className="block">
        <h2 className="block-title">Explorador de Pokémon</h2>
        <div className="panel panel-pad">
          <p className="small muted" style={{ marginTop: 0 }}>Elige un Pokémon y verás su tier, sus estadísticas base, lo que le hace daño y los sets de ejemplo.</p>
          <Explorer />
        </div>
      </section>

      <section id="comparador" className="block">
        <h2 className="block-title">Comparador</h2>
        <div className="panel panel-pad">
          <p className="small muted" style={{ marginTop: 0 }}>Pon dos Pokémon cara a cara: <Tip t="Speed tie">quién es más rápido</Tip>, quién aguanta más y quién pega más fuerte.</p>
          <Comparer />
        </div>
      </section>

      <section id="equipo" className="block">
        <h2 className="block-title">Debilidades de tu equipo</h2>
        <div className="panel panel-pad">
          <p className="small muted" style={{ marginTop: 0 }}>Elige hasta 6 Pokémon y mira qué multiplicador recibe cada uno de cada tipo. Los tipos marcados en rojo golpean a varios a la vez sin que nadie los aguante.</p>
          <TeamCoverage />
        </div>
      </section>

      <section id="calculadora" className="block">
        <h2 className="block-title">Calculadora de estadísticas</h2>
        <div className="panel panel-pad">
        <p className="small muted" style={{ marginTop: 0 }}>Elige un Pokémon, el nivel, la naturaleza y reparte EVs e IVs. Verás las estadísticas finales como en el juego.</p>
        <StatCalculator natures={NATURES} />
        </div>
        <p className="small" style={{ marginTop: 10 }}><Link href="/competitivo/dano" className="move-link">¿Cuánto daño hace un ataque? Abre la calculadora de daño →</Link></p>
      </section>

      <section id="objetos" className="block">
        <h2 className="block-title">Buscador de objetos y naturalezas</h2>
        <div className="panel panel-pad">
          <ItemFinder items={ITEMS_COMP} />
          <h3 className="mini-head" style={{ marginTop: 22 }}>Filtro de naturalezas</h3>
          <NatureFilter natures={NATURES} />
        </div>
      </section>

      <section id="glosario" className="block">
        <h2 className="block-title">Glosario</h2>
        <div className="panel panel-pad"><Glossary /></div>
      </section>
    </main>
  );
}
