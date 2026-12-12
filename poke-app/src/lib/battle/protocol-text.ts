// Poke KBT · src/lib/battle/protocol-text.ts
// Textos en español de los mensajes del protocolo de Showdown (equivalente a data/text.ts del cliente).
// {n} = Pokémon (ya con "el … rival" si hace falta), {de} = "del X"/"de X", {m} = movimiento/habilidad/objeto.

/** Nombres de estados pasajeros y de campo (ids de Showdown) para etiquetas y tooltips. */
export const VOLATILE_LABEL: Record<string, string> = {
  confusion: "Confuso", substitute: "Sustituto", leechseed: "Drenadoras", taunt: "Mofa", encore: "Otra Vez", torment: "Tormento",
  disable: "Anulación", yawn: "Bostezo", curse: "Maldición", nightmare: "Pesadilla", attract: "Enamorado", infatuation: "Enamorado",
  focusenergy: "Foco Energía", ingrain: "Arraigo", aquaring: "Anillo Hídrico", embargo: "Embargo", healblock: "Anticura",
  magnetrise: "Levitón", telekinesis: "Telequinesis", smackdown: "Antiaéreo", powertrick: "Truco Fuerza", foresight: "Profecía",
  miracleeye: "Gran Ojo", uproar: "Alboroto", bide: "Venganza", charge: "Carga", slowstart: "Inicio Lento", perish3: "Canto Mortal 3",
  perish2: "Canto Mortal 2", perish1: "Canto Mortal 1", perish0: "Canto Mortal", dynamax: "Dynamax", protect: "Protegido",
  endure: "Aguante", flinch: "Amedrentado", mustrecharge: "Recarga", twoturnmove: "Cargando", lockedmove: "Desencadenado",
  partiallytrapped: "Atrapado", trapped: "Atrapado", gastroacid: "Bilis", mindreader: "Telépata", lockon: "Fijar Blanco",
  glaive: "Glaive Rush", syrupbomb: "Bomba Jarabe", saltcure: "Salazón", octolock: "Octopresa", tarshot: "Alquitrán",
  stockpile1: "Reserva 1", stockpile2: "Reserva 2", stockpile3: "Reserva 3", laserfocus: "Aguzar", roost: "Respiro", flashfire: "Absorbe Fuego",
  protosynthesis: "Paleosíntesis", quarkdrive: "Carga Cuark", commanding: "Mando", autotomize: "Aligerar", minimize: "Reducción",
  defensecurl: "Rizo Defensa", rage: "Furia", bounced: "Rebote", sparklingaria: "Aria", ragepowder: "Polvo Ira", followme: "Señuelo",
};
export const FIELD_LABEL: Record<string, string> = {
  trickroom: "Espacio Raro", gravity: "Gravedad", magicroom: "Zona Mágica", wonderroom: "Zona Extraña", mudsport: "Chapoteo Lodo",
  watersport: "Hidrochorro", fairylock: "Cerrojo Feérico", iondeluge: "Cortina Plasma", echoedvoice: "Eco Voz",
  electricterrain: "Campo Eléctrico", grassyterrain: "Campo de Hierba", mistyterrain: "Campo de Niebla", psychicterrain: "Campo Psíquico",
};
export const SIDE_LABEL: Record<string, string> = {
  stealthrock: "Trampa Rocas", spikes: "Púas", toxicspikes: "Púas Tóxicas", stickyweb: "Red Viscosa", reflect: "Reflejo",
  lightscreen: "Pantalla de Luz", auroraveil: "Velo Aurora", tailwind: "Viento Afín", safeguard: "Velo Sagrado", mist: "Niebla",
  luckychant: "Conjuro", quickguard: "Anticipo", wideguard: "Vastaguardia", matblock: "Escudo Tatami", craftyshield: "Truco Defensa",
  gmaxsteelsurge: "Metalopúas G-Max", gmaxwildfire: "Fuego G-Max", gmaxvolcalith: "Volcalito G-Max", gmaxcannonade: "Cañonada G-Max", gmaxvinelash: "Latigazo G-Max",
  waterpledge: "Pantano", firepledge: "Mar de Llamas", grasspledge: "Arcoíris", healingwish: "Deseo Cura", lunardance: "Danza Lunar", futuremove: "Ataque futuro",
};
/** Duración máxima habitual (turnos) para mostrar «2/5». 0 = no tiene fin. */
export const SIDE_TURNS: Record<string, number> = { reflect: 5, lightscreen: 5, auroraveil: 5, tailwind: 4, safeguard: 5, mist: 5, luckychant: 5, quickguard: 1, wideguard: 1, matblock: 1, craftyshield: 1 };
export const FIELD_TURNS: Record<string, number> = { trickroom: 5, gravity: 5, magicroom: 5, wonderroom: 5, electricterrain: 5, grassyterrain: 5, mistyterrain: 5, psychicterrain: 5 };
export const MAX_LAYERS: Record<string, number> = { spikes: 3, toxicspikes: 2 };
export const TERRAIN_NAME: Record<string, string> = { electricterrain: "Campo Eléctrico", grassyterrain: "Campo de Hierba", mistyterrain: "Campo de Niebla", psychicterrain: "Campo Psíquico" };

export const STAT_ES: Record<string, string> = { atk: "Ataque", def: "Defensa", spa: "Ataque Especial", spd: "Defensa Especial", spe: "Velocidad", accuracy: "Precisión", evasion: "Evasión" };
const FEM = new Set(["def", "spd", "spe", "accuracy", "evasion"]);
export const statArt = (k: string) => (FEM.has(k) ? "la" : "el");
export const BOOST_ES: Record<string, string> = { atk: "Ataque", def: "Defensa", spa: "At. Esp.", spd: "Def. Esp.", spe: "Velocidad", accuracy: "Precisión", evasion: "Evasión" };

/** Mensaje al empezar un estado pasajero (-start). */
export const START_TEXT: Record<string, string> = {
  confusion: "¡{n} está confuso!", substitute: "¡{n} ha creado un sustituto!", leechseed: "¡{n} ha sido infectado por Drenadoras!",
  taunt: "¡{n} ha caído en la mofa!", encore: "¡{n} tiene que repetir su movimiento!", torment: "¡{n} sufre un tormento!",
  yawn: "¡{n} tiene sueño!", curse: "¡{n} se ha cortado y ha maldecido al rival!", nightmare: "¡{n} ha empezado a tener pesadillas!",
  attract: "¡{n} se ha enamorado!", infatuation: "¡{n} se ha enamorado!", focusenergy: "¡{n} se está concentrando!", ingrain: "¡{n} ha echado raíces!",
  aquaring: "¡{n} se ha envuelto en un velo de agua!", embargo: "¡{n} no puede usar objetos!", healblock: "¡{n} no puede recuperar vida!",
  magnetrise: "¡{n} levita gracias al electromagnetismo!", telekinesis: "¡{n} ha sido elevado por telequinesis!", smackdown: "¡{n} ha caído al suelo!",
  powertrick: "¡{n} ha intercambiado su Ataque y su Defensa!", foresight: "¡{n} ha sido identificado!", miracleeye: "¡{n} ha sido identificado!",
  uproar: "¡{n} ha armado un alboroto!", bide: "¡{n} está acumulando energía!", charge: "¡{n} se está cargando de electricidad!",
  slowstart: "¡{n} no está dando todo de sí!", dynamax: "¡{n} se ha dinamaximizado!", gastroacid: "¡Se ha anulado la habilidad {de}!",
  mindreader: "¡{n} ha fijado su objetivo!", lockon: "¡{n} ha fijado su objetivo!", laserfocus: "¡{n} se ha concentrado a fondo!",
  octolock: "¡{n} ya no puede escapar!", saltcure: "¡{n} ha sido curado con sal!", syrupbomb: "¡{n} ha quedado cubierto de jarabe!",
  tarshot: "¡{n} se ha cubierto de alquitrán!", minimize: "¡{n} se ha hecho pequeñito!", autotomize: "¡{n} se ha vuelto más ligero!",
  disable: "¡{m} {de} ha sido anulado!", perish3: "Canto Mortal: {n} caerá en 3 turnos.", perish2: "Canto Mortal: {n} caerá en 2 turnos.",
  perish1: "Canto Mortal: {n} caerá en 1 turno.", perish0: "¡Se ha cumplido el Canto Mortal {de}!", stockpile1: "¡{n} ha reservado energía! (1)",
  stockpile2: "¡{n} ha reservado energía! (2)", stockpile3: "¡{n} ha reservado energía! (3)", flinch: "", protosynthesis: "", quarkdrive: "",
};
/** Mensaje al terminar un estado pasajero (-end). */
export const END_TEXT: Record<string, string> = {
  confusion: "¡{n} ya no está confuso!", substitute: "¡El sustituto {de} se ha desvanecido!", leechseed: "", taunt: "¡{n} ya no está provocado!",
  encore: "¡{n} ya no tiene que repetir!", torment: "¡{n} ya no sufre el tormento!", disable: "¡{n} ya puede usar sus movimientos!",
  yawn: "", curse: "", nightmare: "", attract: "¡{n} ya no está enamorado!", infatuation: "¡{n} ya no está enamorado!", focusenergy: "",
  embargo: "¡{n} ya puede usar objetos!", healblock: "¡{n} ya puede curarse!", magnetrise: "¡{n} ya no levita!", telekinesis: "¡{n} ya no levita!",
  uproar: "¡{n} ha calmado su alboroto!", slowstart: "¡{n} ya rinde al máximo!", dynamax: "¡{n} ha vuelto a su tamaño normal!", bide: "¡{n} libera su energía!",
  charge: "", laserfocus: "", lockon: "", mindreader: "", minimize: "", stockpile: "¡{n} ha liberado su reserva de energía!", gastroacid: "",
  ingrain: "", aquaring: "", smackdown: "", powertrick: "", foresight: "", miracleeye: "", octolock: "", saltcure: "", syrupbomb: "", tarshot: "",
};
/** Habilidades que se anuncian al activarse sin otra explicación. */
export const ABILITY_TEXT: Record<string, string> = {
  intimidate: "¡Intimidación {de} ha asustado al rival!", drought: "¡Sequía {de} ha hecho salir el sol!", drizzle: "¡Llovizna {de} ha hecho llover!",
  sandstream: "¡Chorro Arena {de} ha levantado una tormenta de arena!", snowwarning: "¡Nevada {de} ha hecho nevar!", electricsurge: "¡Electrogénesis {de} ha creado un campo eléctrico!",
  grassysurge: "¡Herbogénesis {de} ha creado un campo de hierba!", mistysurge: "¡Neblogénesis {de} ha creado un campo de niebla!", psychicsurge: "¡Psicogénesis {de} ha creado un campo psíquico!",
  pressure: "¡{n} ejerce presión!", moldbreaker: "¡{n} rompe los esquemas!", teravolt: "¡{n} emana una aura reventadora!", turboblaze: "¡{n} emana una aura llameante!",
  unnerve: "¡El rival está demasiado nervioso para comer bayas!", mirrorarmor: "¡Espejo Mágico {de} ha devuelto el efecto!", neutralizinggas: "¡Gas Reactivo ha llenado el ambiente!",
  asoneglastrier: "¡{n} tiene dos habilidades!", asonespectrier: "¡{n} tiene dos habilidades!", curiousmedicine: "¡Medicina Curiosa {de} ha reiniciado los cambios del aliado!",
  frisk: "¡Cacheo {de} ha revelado un objeto!", forewarn: "¡Alerta {de} ha detectado un movimiento!", anticipation: "¡{n} tiembla de anticipación!",
  shadowtag: "", arenatrap: "", magnetpull: "", windrider: "", orichalcumpulse: "¡El sol abrasador despierta el pulso de {n}!", hadronengine: "¡El Campo Eléctrico activa el motor de {n}!",
  embodyaspect: "", supremeoverlord: "¡{n} saca fuerza de sus compañeros caídos!", costar: "¡{n} ha copiado los cambios de su aliado!", zerotohero: "¡{n} ha completado su transformación!",
  terashift: "¡{n} ha cambiado de forma!", terashell: "¡Teracaparazón {de} atenúa el golpe!", teraformzero: "¡Teraformación 0 {de} ha despejado el clima y el terreno!",
  commander: "", sharpness: "", windpower: "¡{n} se ha cargado de electricidad!", electromorphosis: "¡{n} se ha cargado de electricidad!",
};
/** Razones de «cant» (el Pokémon no puede moverse). */
export const CANT_TEXT: Record<string, string> = {
  par: "¡{n} está paralizado y no se puede mover!", slp: "¡{n} está dormido como un tronco!", frz: "¡{n} está congelado!", flinch: "¡{n} se ha amedrentado!",
  recharge: "¡{n} tiene que recargar energía!", attract: "¡{n} está enamorado y no puede atacar!", taunt: "¡{n} no puede usar {m} por la mofa!",
  torment: "¡{n} no puede usar el mismo movimiento dos veces!", disable: "¡{m} {de} está anulado!", imprison: "¡{n} no puede usar {m} por Anticipo!",
  heal: "¡{n} no puede usar {m} por el bloqueo de cura!", healblock: "¡{n} no puede usar {m} por Anticura!", gravity: "¡{n} no puede usar {m} por la gravedad!",
  throatchop: "¡{n} no puede usar sonidos!", truant: "¡{n} está holgazaneando!", sleeptalk: "", focuspunch: "¡{n} ha perdido la concentración!",
  nopp: "¡{n} no tiene PP para {m}!", skydrop: "¡{n} está en el aire!", offstage: "", dynamax: "¡{n} no puede usar {m} dinamaximizado!", bide: "", confusion: "",
  sandstorm: "", unknown: "¡{n} no puede moverse!",
};
export const CONFUSED_HIT = "¡Está tan confuso que se ha hecho daño solo!";
