import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { PUBLIC_COLUMNS, type Profile } from "@/lib/profile";
import { spriteUrl, type TypeId } from "@/lib/pokemon";
import Avatar, { Tag } from "@/components/Avatar";
import TypeBadge from "@/components/TypeBadge";
import { pokemonCount } from "@/lib/pokedex-server";

const SECTIONS = [
  { href: "/pokedex", title: "Pokédex", text: "Todos los Pokémon de la 1ª a la 9ª generación, con formas regionales y megas.", ready: true },
  { href: "/regiones", title: "Regiones", text: "Mapa, gimnasios, Alto Mando, iniciales y Pokédex de cada región, de Kanto a Paldea.", ready: true },
  { href: "/tipos", title: "Tabla de tipos", text: "Eficacias, debilidades e inmunidades, con calculadora de doble tipo.", ready: true },
  { href: "/movimientos", title: "Movimientos", text: "Todos los movimientos con potencia, precisión, categoría, efecto y quién los aprende.", ready: true },
  { href: "/objetos", title: "Objetos", text: "Objetos equipables, bayas, Poké Balls, megapiedras y medicinas.", ready: true },
  { href: "/estados", title: "Estados, climas y campos", text: "Quemadura, parálisis, sueño… y cómo funcionan el clima y los campos.", ready: true },
  { href: "/nuzlocke", title: "Salas de Nuzlocke", text: "Crea una sala, comparte el código y seguid en directo equipos, vidas, medallas y muertes.", ready: true },
  { href: "/retos", title: "Retos", text: "Nuzlocke, Soul Link, Monotipo, Genlocke… con sus reglas y un generador para vuestras partidas.", ready: true },
  { href: "/hackroms", title: "Hackroms", text: "Los hackroms más jugados, con información y enlace a su página oficial.", ready: true },
  { href: "/equipos", title: "Teambuilder", text: "Monta equipos con movimientos, objetos, EVs y Teratipo. Importa y exporta en formato Showdown.", ready: true },
  { href: "/trivia", title: "Trivia semanal", text: "Cinco preguntas nuevas cada lunes, un solo intento y clasificación del grupo.", ready: true },
  { href: "/siluetas", title: "¿Quién es ese Pokémon?", text: "Adivina los 1025 Pokémon por su silueta. Tu progreso se guarda.", ready: true },
  { href: "/combate", title: "Combates", text: "Combate con el motor de Showdown contra otros miembros o contra la IA, con tu equipo o al azar.", ready: true },
  { href: "/competitivo", title: "Competitivo", text: "Guía para empezar, tiers de Smogon, naturalezas, calculadora de estadísticas y sets en cada ficha.", ready: true },
];

export default async function HomePage() {
  const { member: me, access } = await getViewer();
  if (access !== "ok") redirect("/acceso");
  const { data: members } = await db().from("members").select(PUBLIC_COLUMNS).not("pw_hash", "is", null).order("created_at");

  return (
    <main className="container">
      <section className="panel hero">
        <div className="label">Poke KBT · Equipo KBT</div>
        <h1 style={{ margin: "10px 0 8px", fontSize: "clamp(2rem, 5vw, 3rem)" }}>Hola, <span className="grad-text">{me?.display_name ?? "entrenador"}</span></h1>
        <p className="muted" style={{ margin: 0, maxWidth: 560 }}>La web privada de Pokémon del equipo KBT. <b style={{ color: "var(--text)" }} className="mono">{pokemonCount()}</b> Pokémon y formas, de Kanto a Paldea.</p>
        <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
          <Link href="/pokedex" className="btn btn-gold">Abrir la Pokédex</Link>
          <Link href="/tipos" className="btn">Tabla de tipos</Link>
        </div>
      </section>

      <h2 className="section-title">Secciones</h2>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))" }}>
        {SECTIONS.map((s, i) =>
          s.ready && s.href ? (
            <Link key={s.title} href={s.href} className="card section-card">
              <span className="num">{String(i + 1).padStart(2, "0")}</span>
              <span className="go" aria-hidden="true">→</span>
              <h3>{s.title}</h3>
              <p className="muted small" style={{ marginBottom: 0 }}>{s.text}</p>
            </Link>
          ) : (
            <div key={s.title} className="card section-card" style={{ opacity: 0.55 }}>
              <span className="num">{String(i + 1).padStart(2, "0")}</span>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <h3>{s.title}</h3><span className="pill">Próximamente</span>
              </div>
              <p className="muted small" style={{ marginBottom: 0 }}>{s.text}</p>
            </div>
          ),
        )}
      </div>

      <h2 className="section-title" style={{ marginTop: 34 }}>Miembros ({members?.length ?? 0})</h2>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
        {(members as unknown as Profile[] | null)?.map((m) => (
          <div key={m.id} className="card member-card">
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <Avatar profile={m} size={56} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{m.display_name} <Tag text={m.tag_text} color={m.tag_color} /></div>
                {m.bio && <div className="muted small" style={{ fontStyle: "italic" }}>“{m.bio}”</div>}
                {m.favorite_type && <div style={{ marginTop: 4 }}><TypeBadge type={m.favorite_type as TypeId} small /></div>}
              </div>
            </div>
            {m.dream_team.length > 0 && (
              <div style={{ display: "flex", gap: 2, marginTop: 10 }}>
                {m.dream_team.map((id, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={spriteUrl(id)} alt="" width={44} height={44} style={{ imageRendering: "pixelated" }} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
