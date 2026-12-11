// Poke KBT · src/lib/conditions.ts
// Problemas de estado, estados temporales, climas y campos (mecánicas de la 9ª generación).
// "moves" son ids de movimientos de ejemplo (enlazan a su ficha).
import type { TypeId } from "./pokemon";

export type Condition = {
  id: string; name: string; short?: string; color: string; type?: TypeId;
  summary: string; effects: string[]; immune?: string; cure?: string; moves?: number[];
};

export const STATUS: Condition[] = [
  {
    id: "quemadura", name: "Quemadura", short: "QUE", color: "#ff7a45", type: "fire",
    summary: "Daña cada turno y reduce a la mitad el daño de los ataques físicos.",
    effects: ["Pierde 1/16 de sus PS máximos al final de cada turno.", "Sus movimientos físicos hacen la mitad de daño (salvo con la habilidad Agallas o con Fachada)."],
    immune: "Pokémon de tipo Fuego y los que tienen las habilidades Velo Agua, Pompa o Termoconversión.",
    cure: "Antiquemar, Baya Safre, Baya Ziuela, Cura Total, Descanso, Cascabel Cura o Aromaterapia.",
    moves: [261, 503, 424],
  },
  {
    id: "paralisis", name: "Parálisis", short: "PAR", color: "#ffd447", type: "electric",
    summary: "Reduce la Velocidad a la mitad y a veces impide moverse.",
    effects: ["Su Velocidad baja a la mitad.", "Cada turno tiene un 25 % de probabilidad de no poder moverse."],
    immune: "Pokémon de tipo Eléctrico. Los de tipo Tierra son inmunes a Onda Trueno (no a otras fuentes).",
    cure: "Antiparalizador, Baya Zreza, Baya Ziuela, Cura Total o Descanso.",
    moves: [86, 609],
  },
  {
    id: "veneno", name: "Envenenamiento", short: "ENV", color: "#b35ee0", type: "poison",
    summary: "Daña un poco cada turno.",
    effects: ["Pierde 1/8 de sus PS máximos al final de cada turno."],
    immune: "Pokémon de tipo Veneno y Acero (salvo contra un Pokémon con la habilidad Corrosión).",
    cure: "Antídoto, Baya Meloc, Baya Ziuela, Cura Total o Descanso.",
    moves: [390],
  },
  {
    id: "toxico", name: "Envenenamiento grave", short: "TOX", color: "#8f3fc4", type: "poison",
    summary: "Como el veneno, pero el daño crece cada turno.",
    effects: ["Pierde 1/16 de sus PS el primer turno, 2/16 el segundo, 3/16 el tercero… hasta 15/16.", "Si cambia de Pokémon, el contador vuelve a empezar desde 1/16."],
    immune: "Igual que el envenenamiento. Los Pokémon de tipo Veneno que usan Tóxico nunca fallan.",
    cure: "Antídoto, Baya Meloc, Baya Ziuela, Cura Total o Descanso.",
    moves: [92],
  },
  {
    id: "sueno", name: "Sueño", short: "DOR", color: "#8ea4c8",
    summary: "No puede atacar durante 1 a 3 turnos.",
    effects: ["Duerme entre 1 y 3 turnos (Descanso: siempre 2).", "Solo puede usar Sonámbulo y Ronquido mientras duerme.", "En Showdown y en competitivo se usa la «cláusula de sueño»: solo un Pokémon rival dormido a la vez."],
    immune: "Pokémon con Insomnio, Espíritu Vital o Dulce Velo, y los que están en Campo Eléctrico o de Niebla. Los de tipo Planta son inmunes a Espora y Somnífero.",
    cure: "Despertar, Baya Atania, Baya Ziuela, Cura Total o despertarse solo.",
    moves: [147, 79, 281],
  },
  {
    id: "congelacion", name: "Congelación", short: "CON", color: "#6fd3f0", type: "ice",
    summary: "No puede moverse hasta descongelarse.",
    effects: ["Cada turno tiene un 20 % de probabilidad de descongelarse.", "Se descongela al instante si recibe un ataque de Fuego o Escaldar, o si usa un movimiento como Rueda Fuego o Llama Final.", "Bajo sol intenso nadie puede congelarse."],
    immune: "Pokémon de tipo Hielo y con la habilidad Escudo Magma.",
    cure: "Antihielo, Baya Perasi, Baya Ziuela, Cura Total o Descanso.",
    moves: [58],
  },
];

export const VOLATILE: Condition[] = [
  { id: "confusion", name: "Confusión", color: "#e07ab8", summary: "Puede golpearse a sí mismo durante 2 a 5 turnos.", effects: ["Cada turno tiene un 33 % de probabilidad de atacarse a sí mismo (potencia 40, físico, sin tipo).", "Desaparece al cambiar de Pokémon."], cure: "Baya Caquic, Baya Ziuela o cambiar de Pokémon.", moves: [109, 207] },
  { id: "enamoramiento", name: "Enamoramiento", color: "#ff7aa8", summary: "La mitad de las veces no ataca.", effects: ["50 % de probabilidad de no moverse cada turno.", "Solo afecta a Pokémon del sexo contrario."], cure: "Hierba Mental o cambiar de Pokémon.", moves: [213] },
  { id: "retroceso", name: "Retroceso", color: "#c9a26b", summary: "Pierde el turno si le golpean antes.", effects: ["Solo funciona si el atacante se mueve primero en ese turno.", "Sorpresa siempre hace retroceder (solo el primer turno en el campo)."], immune: "Pokémon con la habilidad Fuerza Mental.", moves: [252] },
  { id: "drenadoras", name: "Drenadoras", color: "#5fd38d", type: "grass", summary: "Le roban PS cada turno.", effects: ["Pierde 1/8 de sus PS cada turno y el rival los recupera."], immune: "Pokémon de tipo Planta.", cure: "Cambiar de Pokémon o Giro Rápido.", moves: [73] },
  { id: "atrapado", name: "Atrapado", color: "#c98a4a", summary: "No puede huir y pierde PS durante 4-5 turnos.", effects: ["Pierde 1/8 de sus PS cada turno (1/6 si el atacante lleva Banda Atadura).", "No puede cambiar de Pokémon mientras dure."], immune: "Los Pokémon de tipo Fantasma siempre pueden cambiar.", cure: "Giro Rápido o esperar a que termine.", moves: [35] },
  { id: "maldicion", name: "Maldición", color: "#7a6ad8", type: "ghost", summary: "Pierde 1/4 de sus PS cada turno.", effects: ["Solo cuando la usa un Pokémon de tipo Fantasma: el usuario pierde la mitad de sus PS y el objetivo queda maldito."], cure: "Cambiar de Pokémon.", moves: [174] },
  { id: "bostezo", name: "Somnolencia", color: "#8ea4c8", summary: "Se dormirá al final del siguiente turno.", effects: ["Si sigue en el campo al terminar el turno siguiente, se duerme."], cure: "Cambiar de Pokémon antes de que se duerma.", moves: [281] },
  { id: "canto-mortal", name: "Canto Mortal", color: "#9b96ad", summary: "Se debilita en 3 turnos si no cambia.", effects: ["Todos los que lo oyen se debilitan al final del tercer turno.", "Cambiar de Pokémon quita la cuenta atrás."], immune: "Pokémon con la habilidad Insonorizar.", moves: [195] },
];

export const WEATHER: Condition[] = [
  { id: "sol", name: "Sol intenso", color: "#ffb347", type: "fire", summary: "Dura 5 turnos (8 con Roca Calor).", effects: ["Movimientos de Fuego ×1,5 y de Agua ×0,5.", "Rayo Solar y Cuchilla Solar no necesitan cargar.", "Nadie puede congelarse. Síntesis y Sol Matinal curan 2/3."], moves: [241] },
  { id: "lluvia", name: "Lluvia", color: "#5b8cff", type: "water", summary: "Dura 5 turnos (8 con Roca Lluvia).", effects: ["Movimientos de Agua ×1,5 y de Fuego ×0,5.", "Trueno y Vendaval aciertan siempre.", "Rayo Solar hace la mitad de daño."], moves: [240] },
  { id: "arena", name: "Tormenta de arena", color: "#c9a26b", type: "rock", summary: "Dura 5 turnos (8 con Roca Suave).", effects: ["Daña 1/16 de los PS cada turno, salvo a los tipos Roca, Tierra y Acero.", "Los Pokémon de tipo Roca reciben +50 % de Defensa Especial."], moves: [201] },
  { id: "nieve", name: "Nieve", color: "#a8e4f5", type: "ice", summary: "Dura 5 turnos (8 con Roca Helada). Sustituye al granizo desde la 9ª generación.", effects: ["Los Pokémon de tipo Hielo reciben +50 % de Defensa.", "Ventisca acierta siempre.", "No hace daño (el granizo antiguo sí lo hacía)."], moves: [883] },
];

export const TERRAIN: Condition[] = [
  { id: "electrico", name: "Campo Eléctrico", color: "#ffd447", type: "electric", summary: "5 turnos (8 con Cubresuelos). Afecta a los Pokémon que tocan el suelo.", effects: ["Movimientos Eléctricos ×1,3.", "Nadie en el suelo puede quedarse dormido."], moves: [604] },
  { id: "hierba", name: "Campo de Hierba", color: "#5fd38d", type: "grass", summary: "5 turnos (8 con Cubresuelos). Afecta a los Pokémon que tocan el suelo.", effects: ["Movimientos de Planta ×1,3.", "Cura 1/16 de los PS al final de cada turno.", "Terremoto, Magnitud y Terratemblor hacen la mitad de daño."], moves: [580] },
  { id: "niebla", name: "Campo de Niebla", color: "#ff9ad5", type: "fairy", summary: "5 turnos (8 con Cubresuelos). Afecta a los Pokémon que tocan el suelo.", effects: ["Los movimientos de Dragón contra ellos hacen la mitad.", "No pueden sufrir problemas de estado ni confusión."], moves: [581] },
  { id: "psiquico", name: "Campo Psíquico", color: "#ff6fa0", type: "psychic", summary: "5 turnos (8 con Cubresuelos). Afecta a los Pokémon que tocan el suelo.", effects: ["Movimientos Psíquicos ×1,3.", "Bloquea los movimientos con prioridad contra ellos (como Sorpresa o Velocidad Extrema)."], moves: [678] },
];
