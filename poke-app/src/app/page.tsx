// Poke KBT · src/app/page.tsx (ruta /)
// Portada: una página larga con la cabecera, una vista previa de cada sección (por grupos) y los miembros.
// Cada vista previa enlaza a su sección completa. Lo "del día" cambia cada día y es igual para todo el grupo.
import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { PUBLIC_COLUMNS, type Profile } from "@/lib/profile";
import { shinySprite } from "@/lib/shiny";
import { artworkUrl, padDex, spriteUrl, TYPE_NAME, type TypeId } from "@/lib/pokemon";
import { CAT_NAME, itemSprite } from "@/lib/moves";
import { STATUS, WEATHER } from "@/lib/conditions";
import { TIERS } from "@/lib/competitive";
import Avatar, { Tag } from "@/components/Avatar";
import TypeBadge from "@/components/TypeBadge";
import CatBadge from "@/components/CatBadge";
import RegionMap from "@/components/RegionMap";
import { INDEX, pokemonCount } from "@/lib/pokedex-server";
import { GROUPS, SECTIONS, type Section } from "@/lib/sections";
import DinoGame from "@/components/DinoGame";
import { communityPreviews, dailyPicks, memberPreviews } from "./_home/data";

const sprite = (id: number, size = 56, key: number | string = id) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img key={key} src={spriteUrl(id)} alt="" width={size} height={size} loading="lazy" className="px" />
);

/** Estado vacío cuidado: tres sprites y una llamada a la acción, en vez de un hueco. */
function Empty({ ids, text, cta }: { ids: number[]; text: string; cta: string }) {
  return (
    <div className="pv-empty-sprites">
      <div className="pv-strip pv-three">{ids.map((id) => sprite(id, 56, id))}</div>
      <span className="small muted">{text}</span>
      <span className="pv-cta">{cta} →</span>
    </div>
  );
}

export default async function HomePage() {
  const { member: me, access } = await getViewer();
  if (access !== "ok") redirect("/acceso");
  const [{ data: members }, mine, comm] = await Promise.all([
    db().from("members").select(PUBLIC_COLUMNS).not("pw_hash", "is", null).order("created_at"),
    me ? memberPreviews(me.id) : Promise.resolve(null),
    communityPreviews(),
  ]);
  const d = dailyPicks();
  const total = pokemonCount();

  const preview: Record<string, { body: React.ReactNode; foot: string }> = {
    pokedex: {
      body: <div className="pv-strip">{d.strip.map((p) => sprite(p.id, 64))}</div>,
      foot: mine?.dex ? `Tu progreso: ${mine.dex.caught} capturados · ${mine.dex.seen} vistos` : `${total} Pokémon y formas, de Kanto a Paldea`,
    },
    regiones: {
      body: <div className="pv-map"><RegionMap region={d.region} mini /></div>,
      foot: `Región del día: ${d.region.name}`,
    },
    habilidades: {
      body: (
        <div className="pv-move">
          <b className="pv-big">{d.ability.name}</b>
          <span className="small muted">{d.ability.text}</span>
        </div>
      ),
      foot: `Habilidad del día · ${d.ability.normal.length} Pokémon`,
    },
    naturalezas: {
      body: (
        <div className="pv-types">
          <div className="pv-row"><span className="muted small">Sube</span><b>+10 % a una estadística</b></div>
          <div className="pv-row"><span className="muted small">Baja</span><b>−10 % a otra</b></div>
          <div className="pv-row"><span className="muted small">EVs</span><b className="mono">252 · 510 total</b></div>
        </div>
      ),
      foot: "25 naturalezas y calculadora de estadísticas",
    },
    tipos: {
      body: (
        <div className="pv-types">
          <div><TypeBadge type={d.type} /></div>
          <div className="pv-row"><span className="muted small">Fuerte contra</span><span className="pv-badges">{d.strong.length ? d.strong.map((t) => <TypeBadge key={t} type={t} small />) : <span className="small muted">nadie</span>}</span></div>
          <div className="pv-row"><span className="muted small">Débil ante</span><span className="pv-badges">{d.weak.map((t) => <TypeBadge key={t} type={t} small />)}</span></div>
        </div>
      ),
      foot: `Tipo del día: ${TYPE_NAME[d.type]}`,
    },
    movimientos: {
      body: (
        <div className="pv-move">
          <b className="pv-big">{d.move.name}</b>
          <div className="pv-badges"><TypeBadge type={d.move.type} small /><CatBadge cat={d.move.cat} /></div>
          <div className="pv-stats mono small"><span>Pot. <b>{d.move.power ?? "—"}</b></span><span>Prec. <b>{d.move.acc ?? "—"}</b></span><span>PP <b>{d.move.pp ?? "—"}</b></span></div>
        </div>
      ),
      foot: `Movimiento del día · ${CAT_NAME[d.move.cat]}`,
    },
    objetos: {
      body: (
        <div className="pv-item">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="item-icon"><img src={itemSprite(d.item.slug)} alt="" width={40} height={40} loading="lazy" /></span>
          <div style={{ minWidth: 0 }}><b>{d.item.name}</b><p className="small muted pv-clamp">{d.item.text}</p></div>
        </div>
      ),
      foot: `Objeto del día · ${d.item.cat}`,
    },
    estados: {
      body: (
        <div className="pv-badges pv-conds">
          {STATUS.slice(0, 6).map((c) => <span key={c.id} className="cond-short" style={{ "--c": c.color } as React.CSSProperties}>{c.name}</span>)}
          {WEATHER.slice(0, 4).map((c) => <span key={c.id} className="pill">{c.name}</span>)}
        </div>
      ),
      foot: `${STATUS.length} problemas de estado, climas y campos`,
    },
    combate: {
      body: mine?.battles ? (
        <div className="pv-nums">
          <div><b className="pv-big mono">{mine.battles.open}</b><span className="small muted">{mine.battles.open === 1 ? "reto abierto" : "retos abiertos"}</span></div>
          <div><b className="pv-big mono">{mine.battles.mine}</b><span className="small muted">{mine.battles.mine === 1 ? "combate tuyo en curso" : "combates tuyos en curso"}</span></div>
        </div>
      ) : <Empty ids={[6, 9, 3]} text="Reta a otro miembro o practica contra la IA." cta="Empezar un combate" />,
      foot: "Contra la IA o contra el grupo",
    },
    equipos: {
      body: mine?.teams?.count ? (
        <div>
          <div className="pv-strip">{mine.teams.sprites.map((id, i) => sprite(id, 56, i))}</div>
          <div className="small muted" style={{ marginTop: 6 }}>Último: <b style={{ color: "var(--text)" }}>{mine.teams.name}</b></div>
        </div>
      ) : <Empty ids={[25, 133, 149]} text="Aún no tienes equipos. Monta el primero o impórtalo de Showdown." cta="Crear equipo" />,
      foot: mine?.teams ? `${mine.teams.count} ${mine.teams.count === 1 ? "equipo guardado" : "equipos guardados"}` : "Importa y exporta en formato Showdown",
    },
    competitivo: {
      body: (
        <div>
          <div className="pv-strip">{d.ou.map((p) => sprite(p.id, 56))}</div>
          <div className="pv-badges" style={{ marginTop: 8 }}>{TIERS.slice(1, 7).map((t) => <span key={t.id} className="pill">{t.id}</span>)}</div>
        </div>
      ),
      foot: "Pokémon de OU del día y tiers de Smogon",
    },
    nuzlocke: {
      body: mine?.nuzlocke ? (
        <div className="pv-nums">
          <div><b className="pv-big mono">{mine.nuzlocke.active}</b><span className="small muted">{mine.nuzlocke.active === 1 ? "sala activa" : "salas activas"}</span></div>
          <div><b className="pv-big mono">{mine.nuzlocke.mine}</b><span className="small muted">{mine.nuzlocke.mine === 1 ? "sala tuya" : "salas tuyas"}</span></div>
        </div>
      ) : <Empty ids={[1, 4, 7]} text="Crea una sala y comparte el código con el grupo." cta="Crear sala" />,
      foot: "Equipos, vidas y medallas en directo",
    },
    retos: {
      body: <ul className="pv-list">{d.challenges.map((c) => <li key={c.id}>{sprite(c.mascot, 40)}<span><b>{c.name}</b><small className="muted">{c.players}</small></span></li>)}</ul>,
      foot: "Reglas y generador para vuestras partidas",
    },
    hackroms: {
      body: <ul className="pv-list">{d.hackroms.map((h) => <li key={h.id}>{sprite(h.mascot, 40)}<span><b>{h.name}</b><small className="muted">Basado en {h.base}</small></span></li>)}</ul>,
      foot: "Solo información y enlace oficial",
    },
    trivia: {
      body: mine?.trivia ? (
        mine.trivia.score === null ? (
          <div className="pv-nums"><div><b className="pv-big mono">5</b><span className="small muted">preguntas te esperan esta semana</span></div><div><b className="pv-big mono">{mine.trivia.players}</b><span className="small muted">ya han jugado</span></div></div>
        ) : (
          <div className="pv-nums"><div><b className="pv-big mono">{mine.trivia.score}/5</b><span className="small muted">tus aciertos esta semana</span></div><div><b className="pv-big mono">{mine.trivia.players}</b><span className="small muted">han jugado</span></div></div>
        )
      ) : <Empty ids={[132, 54, 52]} text="Cinco preguntas nuevas cada lunes." cta="Jugar la trivia" />,
      foot: comm.triviaLeader ? `Líder: ${comm.triviaLeader.name} (${comm.triviaLeader.score}/5)` : mine?.trivia?.score === null ? "¡Aún no has jugado esta semana!" : "Preguntas nuevas el lunes",
    },
    siluetas: {
      body: (
        <div>
          <div className="pv-strip">{d.silhouettes.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.id} src={spriteUrl(p.id)} alt="" width={56} height={56} loading="lazy" className="px silhouette" />
          ))}</div>
          {mine?.guess && (
            <div className="pv-progress"><div className="bar"><div style={{ width: `${(mine.guess.found / 1025) * 100}%`, background: "var(--grad)" }} /></div><span className="mono small">{mine.guess.found}/1025</span></div>
          )}
        </div>
      ),
      foot: mine?.guess ? `Llevas ${mine.guess.found} de 1025` : "Adivina los 1025 Pokémon",
    },
    shiny: {
      body: mine?.shiny?.active.length ? (
        <div>
          <div className="pv-strip pv-shiny">{mine.shiny.active.map((h, i) => (
            <div key={i} className="pv-hunt">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shinySprite(h.pokemon)} alt="" width={64} height={64} loading="lazy" className="px" />
              <span className="mono small"><b>{h.count}</b> enc.</span>
            </div>
          ))}</div>
        </div>
      ) : mine?.shiny?.found ? (
        <div className="pv-nums"><div><b className="pv-big mono">{mine.shiny.found}</b><span className="small muted">{mine.shiny.found === 1 ? "shiny encontrado" : "shinies encontrados"}</span></div><div><b className="pv-big mono">{mine.shiny.encounters}</b><span className="small muted">encuentros</span></div></div>
      ) : (
        <div className="pv-empty-sprites">
          <div className="pv-strip pv-shiny">{[6, 130, 25].map((id) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={id} src={shinySprite(id)} alt="" width={64} height={64} loading="lazy" className="px" />
          ))}</div>
          <span className="pv-cta">Empieza tu primera cacería ✦</span>
        </div>
      ),
      foot: mine?.shiny ? (mine.shiny.active.length ? `${mine.shiny.active.length} ${mine.shiny.active.length === 1 ? "cacería en marcha" : "cacerías en marcha"} · ${mine.shiny.encounters} encuentros` : `${mine.shiny.found} encontrados`) : "Contador de encuentros y probabilidad",
    },
    adivina: {
      body: mine?.quiz?.runs ? (
        <div className="pv-nums">
          <div><b className="pv-big mono">{mine.quiz.best}/10</b><span className="small muted">tu mejor marca</span></div>
          <div><b className="pv-big mono">{mine.quiz.runs}</b><span className="small muted">{mine.quiz.runs === 1 ? "partida" : "partidas"}</span></div>
        </div>
      ) : (
        <div className="pv-empty-sprites">
          <div className="pv-strip">{d.silhouettes.slice(0, 4).map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.id} src={spriteUrl(p.id)} alt="" width={56} height={56} loading="lazy" className="px pixelated-blur" />
          ))}</div>
          <span className="pv-cta">Sprite, píxeles, desenfoque o grito</span>
        </div>
      ),
      foot: mine?.quiz?.runs ? `Última partida: ${mine.quiz.last}/10` : "10 Pokémon por partida, cuatro modos",
    },
    torneos: {
      body: comm.torneos ? (
        <div className="pv-nums">
          <div><b className="pv-big mono">{comm.torneos.open}</b><span className="small muted">{comm.torneos.open === 1 ? "abierto para apuntarse" : "abiertos para apuntarse"}</span></div>
          <div><b className="pv-big mono">{comm.torneos.active}</b><span className="small muted">{comm.torneos.active === 1 ? "en juego" : "en juego"}</span></div>
        </div>
      ) : <Empty ids={[150, 384, 483]} text="Crea un torneo y apuntad al grupo." cta="Crear torneo" />,
      foot: comm.torneos?.last ? `Último: ${comm.torneos.last}` : "Eliminatorias con cuadro",
    },
    compartidos: {
      body: comm.shares?.count ? (
        <div>
          <div className="pv-strip">{comm.shares.sprites.map((id, i) => sprite(id, 56, i))}</div>
          <div className="small muted" style={{ marginTop: 6 }}>Último: <b style={{ color: "var(--text)" }}>{comm.shares.name}</b>{comm.shares.by ? ` · de ${comm.shares.by}` : ""}</div>
        </div>
      ) : <Empty ids={[6, 94, 248]} text="Aún nadie ha publicado un equipo. Sé el primero." cta="Publicar equipo" />,
      foot: comm.shares ? `${comm.shares.count} ${comm.shares.count === 1 ? "equipo publicado" : "equipos publicados"}` : "Publica, vota y copia equipos",
    },
    intercambios: {
      body: comm.trades?.count ? (
        <ol className="pv-list">{comm.trades.last.map((t, i) => <li key={i}><span className="pill teal">{t.kind === "busco" ? "Busco" : "Ofrezco"}</span><span>{sprite(t.pokemon, 40, t.pokemon)}</span></li>)}</ol>
      ) : <Empty ids={[133, 134, 135]} text="Aún no hay anuncios. Publica lo que buscas u ofreces." cta="Publicar anuncio" />,
      foot: comm.trades ? `${comm.trades.count} ${comm.trades.count === 1 ? "anuncio abierto" : "anuncios abiertos"}` : "Busco / ofrezco entre miembros",
    },
    calendario: {
      body: comm.calendar?.title ? (
        <div className="pv-move">
          <span className="pill teal">{comm.calendar.kind}</span>
          <b className="pv-big">{comm.calendar.title}</b>
          <span className="small muted">{new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(comm.calendar.at))}</span>
        </div>
      ) : <Empty ids={[25, 39, 143]} text="No hay quedadas a la vista. Crea la primera." cta="Crear evento" />,
      foot: comm.calendar?.count ? `${comm.calendar.count} ${comm.calendar.count === 1 ? "evento próximo" : "eventos próximos"}` : "Quedadas, torneos y retos",
    },
    ranking: {
      body: comm.ranking?.top.length ? (
        <ol className="pv-list pv-rank">{comm.ranking.top.map((t, i) => <li key={i}><b className="mono">{i + 1}</b><span><b>{t.name}</b><small className="muted">{t.w} victorias en {t.n} combates</small></span></li>)}</ol>
      ) : <Empty ids={[68, 257, 448]} text="Aún no hay combates entre miembros. ¡Reta a alguien!" cta="Retar a alguien" />,
      foot: comm.ranking ? `${comm.ranking.total} combates registrados` : "Victorias, rachas y Pokémon más usados",
    },
  };

  // Color de acento y Pokémon de marca de agua de cada tarjeta (solo decoración).
  const ACC: Record<string, [string, number]> = {
    pokedex: ["#ef4444", 25], regiones: ["#22c55e", 6], tipos: ["#a855f7", 150], movimientos: ["#f97316", 68],
    objetos: ["#eab308", 143], estados: ["#06b6d4", 131], habilidades: ["#ec4899", 94], naturalezas: ["#84cc16", 133],
    combate: ["#ef4444", 6], equipos: ["#3b82f6", 149], torneos: ["#f59e0b", 384], competitivo: ["#8b5cf6", 445],
    nuzlocke: ["#64748b", 92], shiny: ["#facc15", 130], retos: ["#14b8a6", 448], hackroms: ["#f43f5e", 137],
    compartidos: ["#0ea5e9", 39], calendario: ["#22d3ee", 175], intercambios: ["#10b981", 235], trivia: ["#d946ef", 202],
    ranking: ["#f97316", 289], adivina: ["#6366f1", 201], siluetas: ["#94a3b8", 150],
  };
  const card = (s: Section, i = 0) => (
    <Link key={s.id} prefetch={false} href={s.href} className="card pv-card" style={{ "--acc": ACC[s.id]?.[0] ?? "var(--red-1)", "--i": i % 6 } as React.CSSProperties}>
      {ACC[s.id] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={spriteUrl(ACC[s.id][1])} alt="" width={96} height={96} loading="lazy" decoding="async" className="px pv-mark" aria-hidden="true" />
      )}
      <div className="pv-head"><h3>{s.title}</h3><span className="go" aria-hidden="true">→</span></div>
      <p className="small muted pv-text">{s.text}</p>
      <div className="pv-body">{preview[s.id]?.body}</div>
      <div className="pv-foot small">{preview[s.id]?.foot}</div>
    </Link>
  );

  return (
    <main className="container">
      <section className="home-head">
        <div>
          <div className="label">Poke KBT · Equipo KBT</div>
          <h1 className="home-title">Hola, <span className="grad-text">{me?.display_name ?? "entrenador"}</span></h1>
          <p className="page-lead">La web privada de Pokémon del equipo KBT: {total} Pokémon y formas, de Kanto a Paldea, con combates, juegos y salas para jugar juntos.</p>
          <nav className="jump-nav" aria-label="Ir a" style={{ marginTop: 18 }}>
            {GROUPS.map((g) => <a key={g.id} href={`#${g.id}`} className="chip">{g.title}</a>)}
            <a href="#miembros" className="chip">Miembros</a>
          </nav>
        </div>
        <Link prefetch={false} href={`/pokedex/${d.pokemon.id}`} className="panel daily">
          <div className="daily-text">
            <span className="pill teal">Pokémon del día</span>
            <b className="daily-name">{d.pokemon.name}</b>
            <span className="mono small muted">{padDex(d.pokemon.dex)}</span>
            <div className="pv-badges">{d.pokemon.types.map((t: TypeId) => <TypeBadge key={t} type={t} small />)}</div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" decoding="async" src={artworkUrl(d.pokemon.id)} alt={d.pokemon.name} width={150} height={150} className="daily-art" />
        </Link>
      </section>

      <section className="dino-wrap" aria-label="Juego del Pokémon corredor">
        <DinoGame pokemon={me?.favorite_pokemon ?? null} type={me?.favorite_type ?? INDEX.find((p) => p.id === me?.favorite_pokemon)?.types[0] ?? null} />
      </section>

      {GROUPS.map((g, gi) => (
        <section key={g.id} id={g.id} className="block">
          <h2 className="block-title"><span className="block-num mono">{String(gi + 1).padStart(2, "0")}</span>{g.title}</h2>
          <p className="block-lead">{g.text}</p>
          <div className="cards">
            {SECTIONS.filter((s) => s.group === g.id).sort((a, b) => a.title.localeCompare(b.title, "es")).map((s, i) => card(s, i))}
            {g.id === "comunidad" && (
              <a href="#miembros" className="card pv-card" style={{ "--acc": "#f59e0b", "--i": 5 } as React.CSSProperties}>
                <div className="pv-head"><h3>Miembros</h3><span className="go" aria-hidden="true">↓</span></div>
                <p className="small muted pv-text">Los entrenadores del equipo KBT, con su frase, tipo favorito y equipo soñado.</p>
                <div className="pv-body">
                  {members?.length ? <div className="pv-avatars">{(members as unknown as Profile[]).slice(0, 12).map((m) => <Avatar key={m.id} profile={m} size={44} />)}</div> : <div className="pv-empty">Aún no hay miembros con cuenta.</div>}
                </div>
                <div className="pv-foot small">{members?.length ?? 0} {members?.length === 1 ? "miembro" : "miembros"}</div>
              </a>
            )}
          </div>
        </section>
      ))}

      <section id="miembros" className="block">
        <h2 className="block-title"><span className="block-num mono">04</span>Miembros <span className="muted">{members?.length ?? 0}</span></h2>
        {members?.length ? (
          <div className="cards">
            {(members as unknown as Profile[]).map((m) => (
              <div key={m.id} className="card member-card">
                <div className="member-head">
                  <Avatar profile={m} size={56} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700 }}>{m.display_name} <Tag text={m.tag_text} color={m.tag_color} /></div>
                    {m.bio && <div className="muted small member-bio">“{m.bio}”</div>}
                    {m.favorite_type && <div style={{ marginTop: 4 }}><TypeBadge type={m.favorite_type as TypeId} small /></div>}
                  </div>
                </div>
                <div className="team-slots" aria-label="Pokémon favoritos">
                  {Array.from({ length: 6 }, (_, i) => {
                    const id = m.dream_team[i];
                    return <div key={i} className={`team-slot${id ? "" : " empty"}`}>{id ? sprite(id, 44, i) : <span className="team-ball" />}</div>;
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty"><b>Aún no hay miembros con cuenta</b>Aparecerán aquí en cuanto entren por primera vez con su código.</div>
        )}
      </section>
    </main>
  );
}
