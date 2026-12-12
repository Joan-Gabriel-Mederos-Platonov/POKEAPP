// Poke KBT · src/lib/sections.ts
// Lista única de secciones de la web: la usan la barra superior, el menú «Más» y la portada.
// Añadir una sección = una línea aquí (y su página en src/app).
export type SectionGroup = "enciclopedia" | "jugar" | "comunidad";
export type Section = {
  id: string; href: string; label: string; title: string; text: string; group: SectionGroup;
  // bar: siempre en la barra · wide: en la barra solo en pantallas muy anchas · more: en el menú «Más»
  place: "bar" | "wide" | "more";
};

export const GROUPS: { id: SectionGroup; title: string; text: string }[] = [
  { id: "enciclopedia", title: "Enciclopedia", text: "Todo lo que necesitas consultar: Pokémon, regiones, tipos, movimientos, objetos y estados." },
  { id: "jugar", title: "Jugar", text: "Monta equipos, combate, juega retos y salas de Nuzlocke con el grupo." },
  { id: "comunidad", title: "Comunidad", text: "Juegos semanales, clasificaciones y los miembros del equipo KBT." },
];

export const SECTIONS: Section[] = [
  { id: "pokedex", href: "/pokedex", label: "Pokédex", title: "Pokédex", group: "enciclopedia", place: "bar", text: "Todos los Pokémon de la 1ª a la 9ª generación, con formas regionales y megas." },
  { id: "regiones", href: "/regiones", label: "Regiones", title: "Regiones", group: "enciclopedia", place: "bar", text: "Mapa, gimnasios, Alto Mando, iniciales y Pokédex de cada región." },
  { id: "tipos", href: "/tipos", label: "Tipos", title: "Tabla de tipos", group: "enciclopedia", place: "bar", text: "Eficacias, debilidades e inmunidades, con calculadora de doble tipo." },
  { id: "movimientos", href: "/movimientos", label: "Movimientos", title: "Movimientos", group: "enciclopedia", place: "wide", text: "Potencia, precisión, categoría, efecto y quién aprende cada movimiento." },
  { id: "objetos", href: "/objetos", label: "Objetos", title: "Objetos", group: "enciclopedia", place: "wide", text: "Objetos equipables, bayas, Poké Balls, megapiedras y medicinas." },
  { id: "estados", href: "/estados", label: "Estados", title: "Estados, climas y campos", group: "enciclopedia", place: "more", text: "Quemadura, parálisis, sueño… y cómo funcionan el clima y los campos." },
  { id: "habilidades", href: "/habilidades", label: "Habilidades", title: "Habilidades", group: "enciclopedia", place: "more", text: "Todas las habilidades con su efecto y los Pokémon que las tienen." },
  { id: "naturalezas", href: "/naturalezas", label: "Naturalezas, EVs e IVs", title: "Naturalezas, EVs e IVs", group: "enciclopedia", place: "more", text: "Qué sube y baja cada naturaleza, y calculadora de estadísticas con nivel, IVs y EVs." },
  { id: "combate", href: "/combate", label: "Combates", title: "Combates", group: "jugar", place: "bar", text: "Motor de Showdown contra otros miembros o contra la IA." },
  { id: "equipos", href: "/equipos", label: "Teambuilder", title: "Teambuilder", group: "jugar", place: "bar", text: "Equipos con movimientos, objetos, EVs y Teratipo, en formato Showdown." },
  { id: "torneos", href: "/torneos", label: "Torneos", title: "Torneos", group: "jugar", place: "more", text: "Eliminatorias entre miembros con cuadro, usando los combates PvP." },
  { id: "competitivo", href: "/competitivo", label: "Competitivo", title: "Competitivo", group: "jugar", place: "more", text: "Guía, tiers de Smogon, naturalezas, calculadora de estadísticas y calculadora de daño." },
  { id: "nuzlocke", href: "/nuzlocke", label: "Nuzlocke", title: "Salas de Nuzlocke", group: "jugar", place: "more", text: "Crea una sala y seguid en directo equipos, vidas, medallas y muertes." },
  { id: "shiny", href: "/shiny", label: "Shiny hunting", title: "Shiny hunting", group: "jugar", place: "more", text: "Contador de encuentros por Pokémon y juego, con probabilidades, histórico y suerte." },
  { id: "retos", href: "/retos", label: "Retos", title: "Retos", group: "jugar", place: "more", text: "Nuzlocke, Soul Link, Monotipo, Genlocke… con sus reglas y un generador." },
  { id: "hackroms", href: "/hackroms", label: "Hackroms", title: "Hackroms", group: "jugar", place: "more", text: "Los hackroms más jugados, con información y enlace a su página oficial." },
  { id: "compartidos", href: "/equipos/compartidos", label: "Equipos compartidos", title: "Equipos compartidos", group: "comunidad", place: "more", text: "Publica tus equipos, vota los mejores y copia los de otros miembros." },
  { id: "calendario", href: "/calendario", label: "Calendario", title: "Calendario del grupo", group: "comunidad", place: "more", text: "Quedadas, torneos y retos con fecha, asistentes y aviso por Discord." },
  { id: "intercambios", href: "/intercambios", label: "Intercambios", title: "Intercambios", group: "comunidad", place: "more", text: "Lista de «busco / ofrezco» entre miembros: Pokémon, juego y notas." },
  { id: "trivia", href: "/trivia", label: "Trivia", title: "Trivia semanal", group: "comunidad", place: "bar", text: "Cinco preguntas nuevas cada lunes, un solo intento y clasificación." },
  { id: "ranking", href: "/ranking", label: "Ranking", title: "Ranking de combates", group: "comunidad", place: "more", text: "Victorias, derrotas, rachas y Pokémon más usados de cada miembro." },
  { id: "adivina", href: "/adivina", label: "Adivina", title: "Adivina el Pokémon", group: "comunidad", place: "more", text: "Quiz de 10 preguntas por sprite pixelado, borroso o grito, con ranking." },
  { id: "siluetas", href: "/siluetas", label: "Siluetas", title: "¿Quién es ese Pokémon?", group: "comunidad", place: "more", text: "Adivina los 1025 Pokémon por su silueta. Tu progreso se guarda." },
];

export const sectionsOf = (g: SectionGroup) => SECTIONS.filter((s) => s.group === g);
