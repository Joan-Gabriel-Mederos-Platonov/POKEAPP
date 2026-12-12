// Poke KBT · src/lib/shiny.ts
// Shiny hunting: métodos con su probabilidad aproximada (1/x por encuentro) y cálculos de suerte.
// Las probabilidades son orientativas (cambian según la generación y el juego).
export type ShinyMethod = { id: string; label: string; odds: number; oddsCharm: number; text: string };

export const SHINY_METHODS: ShinyMethod[] = [
  { id: "random", label: "Encuentros aleatorios", odds: 4096, oddsCharm: 1365, text: "Probabilidad base de las generaciones 6 a 9 (1/4096; con Amuleto Iris ≈ 1/1365)." },
  { id: "masuda", label: "Método Masuda (crianza)", odds: 683, oddsCharm: 512, text: "Crías de padres de idiomas distintos (≈ 1/683; con Amuleto Iris ≈ 1/512)." },
  { id: "sos", label: "Cadena SOS (Sol y Luna)", odds: 315, oddsCharm: 273, text: "Con una cadena de 31 o más llamadas (≈ 1/315)." },
  { id: "lgpe", label: "Combo de capturas (Let's Go)", odds: 1024, oddsCharm: 683, text: "Con combo de 31 o más capturas (≈ 1/1024; con Amuleto Iris ≈ 1/683)." },
  { id: "radar", label: "Poké Radar / pesca en cadena", odds: 100, oddsCharm: 100, text: "Cadena larga de Poké Radar (DPPt/XY) o de pesca (XY). Aprox. 1/100." },
  { id: "outbreak", label: "Brote masivo (Leyendas Arceus)", odds: 128, oddsCharm: 128, text: "Con investigación perfecta y brote masivo (≈ 1/128)." },
  { id: "sandwich", label: "Sándwich brillante (Escarlata y Púrpura)", odds: 1024, oddsCharm: 683, text: "Con el poder Brillante nivel 3 (≈ 1/1024; con Amuleto Iris ≈ 1/683)." },
  { id: "old", label: "Generaciones 2 a 5 (1/8192)", odds: 8192, oddsCharm: 8192, text: "Probabilidad base de las generaciones 2 a 5 (1/8192)." },
  { id: "custom", label: "Otro método", odds: 4096, oddsCharm: 4096, text: "Se calcula con 1/4096. Úsalo si el método no está en la lista." },
];
export const methodOf = (id: string) => SHINY_METHODS.find((m) => m.id === id) ?? SHINY_METHODS[0];
export const oddsOf = (method: string, charm: boolean) => { const m = methodOf(method); return charm ? m.oddsCharm : m.odds; };

export const SHINY_GAMES = [
  "Rojo / Azul / Amarillo", "Oro / Plata / Cristal", "Rubí / Zafiro / Esmeralda", "Rojo Fuego / Verde Hoja",
  "Diamante / Perla / Platino", "HeartGold / SoulSilver", "Negro / Blanco (1 y 2)", "X / Y", "Rubí Omega / Zafiro Alfa",
  "Sol / Luna / Ultra", "Let's Go Pikachu / Eevee", "Espada / Escudo", "Diamante Brillante / Perla Reluciente",
  "Leyendas: Arceus", "Escarlata / Púrpura", "Pokémon GO", "Otro",
];

/** Probabilidad (0-1) de haber conseguido ya al menos un shiny tras `n` encuentros. */
export const chanceByNow = (n: number, odds: number) => 1 - Math.pow(1 - 1 / odds, Math.max(0, n));
/** Encuentros en los que hay un 50 % de probabilidad de haberlo conseguido (la mediana). */
export const medianEncounters = (odds: number) => Math.round(Math.log(0.5) / Math.log(1 - 1 / odds));

export type Hunt = { id: string; pokemon: number; game: string; method: string; charm: boolean; count: number; note: string; found_at: string | null; created_at: string };

export const shinySprite = (id: number) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${id}.png`;
