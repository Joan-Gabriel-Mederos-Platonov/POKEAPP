// Hackroms y juegos fan: solo información y enlace a su página oficial (hilo del autor, repositorio o documentación).

export type Hackrom = {
  id: string; name: string; base: string; author?: string; mascot: number; level: 1 | 2 | 3 | 4 | 5;
  gens: string; summary: string; features: string[]; nuzlocke: boolean; tags: string[];
  links: { label: string; url: string }[];
};

const DRAYANO = { label: "Página del autor (Project Pokémon)", url: "https://projectpokemon.org/home/profile/5596-drayano/" };

export const HACKROMS: Hackrom[] = [
  {
    id: "radical-red", name: "Pokémon Radical Red", base: "Rojo Fuego", author: "soupercell", mascot: 6, level: 5,
    gens: "Pokémon hasta la 9ª generación", nuzlocke: true, tags: ["Dificultad", "Mecánicas modernas", "Megaevoluciones"],
    summary: "Rojo Fuego convertido en un juego muy difícil con mecánicas actuales: los rivales tienen equipos de competitivo y la IA es mucho más lista.",
    features: ["Equipos de entrenadores con estrategias de competitivo.", "Megaevoluciones y movimientos y habilidades actuales.", "Muchas mejoras de comodidad: ver IV y EV, cambiar naturalezas, enseñar movimientos.", "Muy popular para hacer Nuzlocke."],
    links: [{ label: "Hilo oficial (PokéCommunity)", url: "https://www.pokecommunity.com/threads/437688/" }],
  },
  {
    id: "unbound", name: "Pokémon Unbound", base: "Rojo Fuego", author: "Skeli", mascot: 445, level: 4,
    gens: "Pokémon hasta la 8ª generación", nuzlocke: true, tags: ["Región nueva", "Historia", "Varias dificultades"],
    summary: "Uno de los hackroms más completos: una región nueva (Borrius), historia propia y misiones secundarias, con varios niveles de dificultad para elegir.",
    features: ["Región nueva con historia y personajes propios.", "Dificultades: desde normal hasta extrema.", "Megaevoluciones, movimientos Z y Dinamax.", "Muchas misiones secundarias y contenido de postpartida."],
    links: [{ label: "Hilo oficial (PokéCommunity)", url: "https://www.pokecommunity.com/threads/382178/" }],
  },
  {
    id: "run-bun", name: "Pokémon Run & Bun", base: "Esmeralda", author: "dekzeh", mascot: 428, level: 5,
    gens: "Pokémon hasta la 8ª generación", nuzlocke: true, tags: ["Dificultad extrema", "Pensado para Nuzlocke"],
    summary: "Considerado uno de los hackroms más difíciles que existen. Está pensado desde el principio para jugarlo como Nuzlocke.",
    features: ["Cada combate importante es un puzle de estrategia.", "Equipos rivales muy optimizados.", "Calculadoras y documentación hechas por la comunidad."],
    links: [{ label: "Hilo oficial (PokéCommunity)", url: "https://www.pokecommunity.com/threads/493223/" }],
  },
  {
    id: "elite-redux", name: "Pokémon Elite Redux", base: "Esmeralda", mascot: 384, level: 5,
    gens: "Pokémon hasta la 8ª generación", nuzlocke: true, tags: ["Habilidades innatas", "Dificultad"],
    summary: "Esmeralda con un giro enorme: cada Pokémon tiene habilidades innatas además de la normal, lo que cambia por completo el combate.",
    features: ["Hasta cuatro habilidades activas a la vez en cada Pokémon.", "Movimientos y Pokémon rediseñados.", "Modos de dificultad muy exigentes."],
    links: [{ label: "Hilo oficial (PokéCommunity)", url: "https://www.pokecommunity.com/threads/499227/" }],
  },
  {
    id: "emerald-kaizo", name: "Pokémon Emerald Kaizo", base: "Esmeralda", mascot: 330, level: 5,
    gens: "Pokémon de la 1ª a la 3ª generación", nuzlocke: true, tags: ["Dificultad extrema", "Clásico"],
    summary: "Un clásico de los retos: Esmeralda con entrenadores mucho más duros, sin cambiar la esencia del juego original.",
    features: ["Equipos rivales con niveles y estrategias muy altos.", "Mecánicas de la 3ª generación.", "Muy usado en directos de Nuzlocke."],
    links: [{ label: "Hilo oficial (PokéCommunity)", url: "https://www.pokecommunity.com/threads/395830/" }],
  },
  {
    id: "inclement-emerald", name: "Pokémon Inclement Emerald", base: "Esmeralda", mascot: 382, level: 4,
    gens: "Pokémon hasta la 8ª generación", nuzlocke: true, tags: ["Dificultad", "Mecánicas modernas"],
    summary: "Una versión más difícil de Esmeralda con mecánicas y Pokémon actuales, pensada para ser exigente pero justa.",
    features: ["Mecánicas modernas (separación físico/especial, tipo Hada...).", "Entrenadores rediseñados.", "Comodidades como ver IV y EV."],
    links: [{ label: "Hilo oficial (PokéCommunity)", url: "https://www.pokecommunity.com/threads/457039/" }],
  },
  {
    id: "emerald-rogue", name: "Pokémon Emerald Rogue", base: "Esmeralda", author: "Pokabbie", mascot: 132, level: 3,
    gens: "Pokémon hasta la 9ª generación", nuzlocke: false, tags: ["Roguelike", "Partidas cortas"],
    summary: "Esmeralda convertido en un roguelike: cada partida es distinta, con rutas y recompensas al azar. Ideal para partidas rápidas.",
    features: ["Cada intento genera un recorrido nuevo.", "Progreso permanente entre partidas."],
    links: [{ label: "Hilo oficial (PokéCommunity)", url: "https://www.pokecommunity.com/threads/479406/" }],
  },
  {
    id: "renegade-platinum", name: "Pokémon Renegade Platinum", base: "Platino", author: "Drayano", mascot: 487, level: 4,
    gens: "Los 493 Pokémon de la 4ª generación", nuzlocke: true, tags: ["Dificultad", "Todos los Pokémon"],
    summary: "La versión mejorada de Platino: más difícil, con todos los Pokémon de la 4ª generación disponibles y el tipo Hada añadido.",
    features: ["Los 493 Pokémon se pueden conseguir sin intercambios.", "Entrenadores y líderes mucho más fuertes.", "Estadísticas, tipos y movimientos ajustados."],
    links: [DRAYANO],
  },
  {
    id: "sacred-gold", name: "Pokémon Sacred Gold y Storm Silver", base: "HeartGold y SoulSilver", author: "Drayano", mascot: 250, level: 4,
    gens: "Los 493 Pokémon de la 4ª generación", nuzlocke: true, tags: ["Dificultad", "Johto y Kanto"],
    summary: "HeartGold y SoulSilver con dificultad aumentada y todos los Pokémon disponibles, recorriendo Johto y Kanto.",
    features: ["Los 493 Pokémon se pueden conseguir.", "Entrenadores más duros en todo el juego.", "Mejor progresión de niveles."],
    links: [DRAYANO],
  },
  {
    id: "blaze-black", name: "Pokémon Blaze Black 2 y Volt White 2 Redux", base: "Negro 2 y Blanco 2", author: "Drayano", mascot: 646, level: 4,
    gens: "Pokémon de la 1ª a la 5ª generación", nuzlocke: true, tags: ["Dificultad", "Teselia"],
    summary: "Negro 2 y Blanco 2 con mucha más variedad de Pokémon en las rutas y combates más exigentes.",
    features: ["Pokémon de todas las generaciones hasta la 5ª en Teselia.", "Entrenadores más fuertes.", "Ajustes de tipos, habilidades y movimientos."],
    links: [DRAYANO],
  },
  {
    id: "anil", name: "Pokémon Añil", base: "Rojo y Azul (reimaginación)", author: "Eric_Lostie", mascot: 6, level: 3,
    gens: "Pokémon de la 1ª generación, con mecánicas de generaciones posteriores", nuzlocke: true, tags: ["Kanto", "En español", "Tres modos de dificultad"],
    summary: "Una reimaginación de Pokémon Rojo y Azul en Kanto con mecánicas más recientes. Tiene tres modos (Clásico, Completo y Radical) y está hecha por fans en español.",
    features: ["Modo Radical: el más difícil, sin objetos en combate.", "Viaje rápido, tipos visibles en combate y límite de nivel según las medallas.", "Entrenamiento de EV en el Dojo de Ciudad Azafrán.", "Líderes de gimnasio de Hoenn como jefes opcionales."],
    links: [{ label: "Ficha informativa (TV Tropes)", url: "https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/PokemonAnil" }],
  },
  {
    id: "polished-crystal", name: "Pokémon Polished Crystal", base: "Cristal", author: "Rangi42", mascot: 245, level: 2,
    gens: "Pokémon de la 1ª y 2ª generación, con formas extra", nuzlocke: true, tags: ["Remake", "Gráficos", "Johto y Kanto"],
    summary: "Cristal mejorado a fondo: gráficos más bonitos, tipo Hada, separación físico/especial y muchísimo contenido añadido, manteniendo el espíritu original.",
    features: ["Mecánicas modernas y tipo Hada.", "Más Pokémon disponibles y nuevas formas.", "Modo de dificultad opcional.", "Proyecto de código abierto."],
    links: [{ label: "Repositorio oficial (GitHub)", url: "https://github.com/Rangi42/polishedcrystal" }],
  },
  {
    id: "crystal-clear", name: "Pokémon Crystal Clear", base: "Cristal", author: "ShockSlayer", mascot: 157, level: 2,
    gens: "Pokémon de la 1ª y 2ª generación", nuzlocke: true, tags: ["Mundo abierto", "Libertad"],
    summary: "Cristal en mundo abierto: eliges tu inicial, tu aspecto y el orden de los gimnasios, y puedes recorrer Johto y Kanto libremente.",
    features: ["Gimnasios en cualquier orden, con niveles que se adaptan.", "Elección de inicial entre muchos Pokémon.", "Ideal para rejugar Cristal de otra forma."],
    links: [{ label: "Documentación oficial", url: "https://ccdocs.readthedocs.io/en/latest/" }],
  },
];

export const RANDOMIZER = { label: "Universal Pokémon Randomizer ZX (GitHub)", url: "https://github.com/Ajarmar/universal-pokemon-randomizer-zx" };
