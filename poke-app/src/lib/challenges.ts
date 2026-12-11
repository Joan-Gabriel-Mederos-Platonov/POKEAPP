// Retos para jugar los juegos de Pokémon de otra forma. Texto propio.

export type Challenge = {
  id: string; name: string; level: 1 | 2 | 3 | 4 | 5; mascot: number; players: string;
  summary: string; rules: string[]; tips: string[];
};

export const CHALLENGES: Challenge[] = [
  {
    id: "nuzlocke", name: "Nuzlocke", level: 3, mascot: 448, players: "1 jugador",
    summary: "El reto más famoso: cada Pokémon cuenta y cada derrota duele. Te obliga a usar Pokémon que normalmente no elegirías.",
    rules: [
      "Solo puedes capturar el primer Pokémon que encuentres en cada ruta o zona. Si huye o lo debilitas, te quedas sin captura ahí.",
      "Si un Pokémon se debilita, está «muerto»: lo liberas o lo dejas para siempre en una caja de cementerio.",
      "Pon mote a todos tus Pokémon, para encariñarte con ellos.",
      "Si todo tu equipo cae, pierdes el reto.",
    ],
    tips: ["Lleva siempre un Pokémon con Falso Tortazo o similar para no debilitar capturas.", "Sube de nivel en rutas antes de cada líder.", "Revisa el equipo del líder antes de entrar: no es trampa, es estrategia."],
  },
  {
    id: "hardcore", name: "Nuzlocke Hardcore", level: 5, mascot: 94, players: "1 jugador",
    summary: "Las reglas del Nuzlocke más tres que quitan casi toda la ventaja del jugador. Pensado para jugadores con experiencia.",
    rules: [
      "Todas las reglas del Nuzlocke clásico.",
      "Límite de nivel: ningún Pokémon puede superar el nivel del Pokémon más fuerte del siguiente líder o jefe.",
      "Sin objetos curativos en combate (fuera de combate sí se pueden usar).",
      "Modo Set: no te avisan de que el rival va a cambiar de Pokémon, y así no puedes cambiar gratis.",
    ],
    tips: ["Planifica cada combate importante con una calculadora de daño.", "Los objetos equipados (bayas, Restos) se vuelven clave.", "Mejor en juegos con buen equilibrio, como Platino o Negro 2 y Blanco 2."],
  },
  {
    id: "soullink", name: "Soul Link", level: 4, mascot: 380, players: "2 jugadores",
    summary: "Un Nuzlocke a dos: cada uno juega su partida, pero las capturas de la misma ruta quedan unidas para siempre.",
    rules: [
      "Las reglas del Nuzlocke, jugadas por dos personas a la vez (mismo juego o juegos de la misma región).",
      "Las capturas de la misma ruta forman una pareja vinculada.",
      "Si un Pokémon muere, su pareja de la otra partida también muere.",
      "Si uno lleva a un Pokémon en el equipo, el otro debe llevar a su pareja.",
      "Normalmente no se pueden repetir tipos primarios en el equipo entre las parejas.",
    ],
    tips: ["Hablad antes de cada combate importante: un error os afecta a los dos.", "Funciona muy bien en directo por Discord.", "Llevadlo en directo en las salas de Nuzlocke de la web: las muertes de la misma ruta se vinculan solas."],
  },
  {
    id: "randomlocke", name: "Randomlocke", level: 4, mascot: 201, players: "1 jugador o más",
    summary: "Un Nuzlocke con el juego aleatorizado: los Pokémon salvajes, los iniciales, los entrenadores y hasta los movimientos pueden cambiar.",
    rules: [
      "Primero se aleatoriza el juego con un randomizer (por ejemplo, Universal Pokémon Randomizer ZX).",
      "Después se juega con las reglas del Nuzlocke.",
      "Se suele acordar qué se aleatoriza: Pokémon salvajes, entrenadores, habilidades, movimientos, tipos u objetos.",
    ],
    tips: ["Empieza aleatorizando solo los Pokémon salvajes y entrenadores.", "Comparte la semilla (seed) para que varios jugadores tengáis el mismo juego.", "Acepta que habrá muertes injustas: es parte de la gracia."],
  },
  {
    id: "monotype", name: "Monotipo", level: 2, mascot: 133, players: "1 jugador",
    summary: "Pasarte el juego usando solo Pokémon de un tipo. Se puede combinar con el Nuzlocke para hacerlo más difícil.",
    rules: [
      "Eliges un tipo al empezar (o lo eliges al azar).",
      "Todos los Pokémon del equipo deben tener ese tipo (como primer o segundo tipo).",
      "Si un Pokémon solo consigue el tipo al evolucionar, se acuerda antes si vale o no.",
    ],
    tips: ["Tipos fáciles para empezar: Agua o Normal.", "Tipos difíciles: Hielo, Bicho o Hada en juegos antiguos.", "Busca coberturas con movimientos de otros tipos."],
  },
  {
    id: "genlocke", name: "Genlocke", level: 5, mascot: 493, players: "1 jugador",
    summary: "Un Nuzlocke que dura varios juegos seguidos, uno por generación. Solo los supervivientes pasan al siguiente.",
    rules: [
      "Se juega un Nuzlocke en un juego de cada generación, en orden (por ejemplo, de Rojo Fuego a Escarlata).",
      "Al acabar cada juego, los Pokémon del Salón de la Fama pasan al siguiente juego (si se puede, se transfieren; si no, se usa el mismo Pokémon a nivel 5).",
      "Los que mueren no pueden volver en los siguientes juegos.",
      "Si pierdes en cualquier juego, termina todo el Genlocke.",
    ],
    tips: ["Es un reto de meses: apunta las reglas antes de empezar.", "Lleva un registro de muertes y supervivientes.", "Hay variantes por región (Regionlocke) para hacerlo más corto."],
  },
  {
    id: "solo", name: "Solo run", level: 3, mascot: 25, players: "1 jugador",
    summary: "Pasarte todo el juego con un único Pokémon. Un reto de paciencia y estrategia.",
    rules: [
      "Solo puedes usar un Pokémon en todo el juego (normalmente el inicial o el primero que captures).",
      "Puedes capturar otros para usar movimientos fuera de combate (Surf, Corte...), pero no para combatir.",
      "Si se debilita, se suele permitir revivirlo; acordad antes si cuenta como derrota.",
    ],
    tips: ["Elige un Pokémon con buena cobertura de movimientos.", "Usa vitaminas y objetos equipados.", "Los combates dobles obligatorios pueden ser complicados."],
  },
];

export type Clause = { id: string; name: string; text: string; hardcore?: boolean };
export const CLAUSES: Clause[] = [
  { id: "dupes", name: "Cláusula de duplicados", text: "Si el primer Pokémon de una zona es de una línea evolutiva que ya tienes, puedes ignorarlo y probar con el siguiente." },
  { id: "shiny", name: "Cláusula variocolor", text: "Los Pokémon variocolor se pueden capturar siempre, aunque ya hayas capturado en esa zona." },
  { id: "statics", name: "Regalos y estáticos", text: "Los Pokémon de regalo y los que aparecen fijos en el mapa (como Snorlax o los legendarios) no cuentan como la captura de la zona." },
  { id: "nicknames", name: "Motes obligatorios", text: "Todos los Pokémon llevan mote." },
  { id: "levelcap", name: "Límite de nivel", text: "Ningún Pokémon puede superar el nivel del Pokémon más fuerte del siguiente líder o jefe.", hardcore: true },
  { id: "set", name: "Modo Set", text: "Se juega en modo de combate «Fijo»: sin cambios gratis cuando el rival saca otro Pokémon.", hardcore: true },
  { id: "noitems", name: "Sin objetos en combate", text: "No se pueden usar objetos de la mochila durante los combates.", hardcore: true },
  { id: "nolegend", name: "Sin legendarios", text: "No se pueden usar legendarios ni singulares." },
  { id: "noshop", name: "Tienda limitada", text: "No se pueden comprar objetos curativos en las tiendas (solo los que encuentres)." },
  { id: "revive", name: "Un Revivir por gimnasio", text: "Al ganar cada medalla puedes revivir a un Pokémon muerto." },
];
