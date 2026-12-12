// Poke KBT · src/lib/achievements.ts
// Logros e insignias del perfil. Todo se calcula con datos que ya existen (no hay tabla de logros):
// cada logro mira unas estadísticas del miembro y dice cuánto lleva y cuánto falta.

export type MemberStats = {
  seen: number; caught: number; genDone: number;
  nuz: { mons: number; deaths: number; wins: number; cleanWins: number; maxBadges: number; rooms: number };
  games: { triviaWeeks: number; perfectTrivia: number; silhouettes: number };
  teams: number;
  /** Estadísticas de combate. Si es undefined, los logros de combate salen como "próximamente". */
  battle?: { wins: number; losses: number; bestStreak: number };
};

export type Achievement = {
  id: string; name: string; desc: string; icon: string; group: string;
  goal: number; value: (s: MemberStats) => number | null; // null = pendiente (aún sin datos)
};

const A = (group: string, id: string, icon: string, name: string, desc: string, goal: number, value: Achievement["value"]): Achievement => ({ id, name, desc, icon, group, goal, value });

export const ACHIEVEMENTS: Achievement[] = [
  A("Pokédex", "dex-10", "📕", "Aprendiz de entrenador", "Captura 10 Pokémon en tu Pokédex personal.", 10, (s) => s.caught),
  A("Pokédex", "dex-25", "📗", "Pokédex al 25 %", "Captura 257 Pokémon.", 257, (s) => s.caught),
  A("Pokédex", "dex-50", "📘", "Pokédex al 50 %", "Captura 513 Pokémon.", 513, (s) => s.caught),
  A("Pokédex", "dex-75", "📙", "Pokédex al 75 %", "Captura 769 Pokémon.", 769, (s) => s.caught),
  A("Pokédex", "dex-100", "🏆", "¡Pokédex completa!", "Captura los 1025 Pokémon.", 1025, (s) => s.caught),
  A("Pokédex", "dex-seen", "👀", "Ojo de halcón", "Marca como visto al menos 500 Pokémon.", 500, (s) => s.seen),
  A("Pokédex", "dex-gen", "🗺️", "Maestro de región", "Completa todas las capturas de una generación.", 1, (s) => s.genDone),
  A("Nuzlocke", "nuz-first", "⚪", "Primera captura", "Apunta tu primer Pokémon en una sala de Nuzlocke.", 1, (s) => s.nuz.mons),
  A("Nuzlocke", "nuz-win", "🏅", "Primer Nuzlocke completado", "Marca «He ganado» en una sala de Nuzlocke, Hardcore, Soul Link u otro reto.", 1, (s) => s.nuz.wins),
  A("Nuzlocke", "nuz-clean", "💎", "Sin bajas", "Gana un reto sin ninguna muerte en tu equipo.", 1, (s) => s.nuz.cleanWins),
  A("Nuzlocke", "nuz-badges", "🎖️", "Ocho medallas", "Consigue 8 medallas en una sala.", 8, (s) => s.nuz.maxBadges),
  A("Nuzlocke", "nuz-grave", "🪦", "Cementerio concurrido", "Despide a 10 Pokémon en total. Ánimo.", 10, (s) => s.nuz.deaths),
  A("Nuzlocke", "nuz-wins3", "👑", "Veterano del reto", "Gana 3 retos.", 3, (s) => s.nuz.wins),
  A("Juegos", "trivia-perfect", "🧠", "Cerebro Pokémon", "Saca 5 de 5 en la trivia semanal.", 1, (s) => s.games.perfectTrivia),
  A("Juegos", "trivia-weeks", "📅", "Constante", "Responde la trivia durante 4 semanas.", 4, (s) => s.games.triviaWeeks),
  A("Juegos", "silhouettes", "❓", "¿Quién es ese Pokémon?", "Adivina 100 siluetas.", 100, (s) => s.games.silhouettes),
  A("Equipos", "team-1", "🎽", "Primer equipo", "Guarda tu primer equipo en el teambuilder.", 1, (s) => s.teams),
  A("Equipos", "team-5", "📦", "Coleccionista de equipos", "Guarda 5 equipos.", 5, (s) => s.teams),
  A("Combates", "battle-1", "⚔️", "Primera victoria", "Gana tu primer combate.", 1, (s) => s.battle?.wins ?? null),
  A("Combates", "battle-streak5", "🔥", "5 victorias seguidas", "Encadena 5 victorias sin perder.", 5, (s) => s.battle?.bestStreak ?? null),
  A("Combates", "battle-10", "🥇", "Diez victorias", "Gana 10 combates.", 10, (s) => s.battle?.wins ?? null),
  A("Combates", "battle-25", "🏟️", "Leyenda de la arena", "Gana 25 combates.", 25, (s) => s.battle?.wins ?? null),
];

export type AchievementView = { id: string; name: string; desc: string; icon: string; group: string; goal: number; value: number; done: boolean; pending: boolean };

export function evaluate(stats: MemberStats): AchievementView[] {
  return ACHIEVEMENTS.map((a) => {
    const v = a.value(stats);
    return { id: a.id, name: a.name, desc: a.desc, icon: a.icon, group: a.group, goal: a.goal, value: Math.min(v ?? 0, a.goal), done: v !== null && v >= a.goal, pending: v === null };
  });
}
