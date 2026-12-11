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
  { href: "/tipos", title: "Tabla de tipos", text: "Eficacias, debilidades e inmunidades, con calculadora de doble tipo.", ready: true },
  { title: "Movimientos", text: "Todos los movimientos con potencia, precisión, categoría y efecto." },
  { title: "Objetos y estados", text: "Objetos equipables, bayas y todos los problemas de estado." },
  { title: "Regiones", text: "Mapas y resumen de cada región, de Kanto a Paldea." },
  { title: "Combates", text: "Crea equipos y combate entre vosotros o contra la IA con el motor de Showdown." },
  { title: "Nuzlocke", text: "Salas de reto con reglas, vidas y equipo en directo." },
  { title: "Competitivo", text: "Tiers, sets recomendados y el ranking del grupo." },
  { title: "Hackroms", text: "Los hackroms que jugamos, con información y enlaces." },
];

export default async function HomePage() {
  const { member: me, access } = await getViewer();
  if (access !== "ok") redirect("/acceso");
  const { data: members } = await db().from("members").select(PUBLIC_COLUMNS).not("pw_hash", "is", null).order("created_at");

  return (
    <main className="container">
      <div className="label">Poke KBT</div>
      <h1 style={{ margin: "6px 0 6px" }}>Hola, {me?.display_name ?? "entrenador"}</h1>
      <p className="muted" style={{ marginTop: 0 }}>La web privada de Pokémon del equipo KBT. {pokemonCount()} Pokémon y formas, de Kanto a Paldea.</p>

      <h2 className="section-title" style={{ marginTop: 28 }}>Secciones</h2>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))" }}>
        {SECTIONS.map((s) =>
          s.ready && s.href ? (
            <Link key={s.title} href={s.href} className="card">
              <h3>{s.title}</h3>
              <p className="muted small" style={{ marginBottom: 0 }}>{s.text}</p>
            </Link>
          ) : (
            <div key={s.title} className="card" style={{ opacity: 0.6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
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
          <div key={m.id} className="card">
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
