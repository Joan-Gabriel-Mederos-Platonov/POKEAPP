// Poke KBT · src/lib/battle/spectate.ts
// Registro público de un combate para los espectadores: sale del registro de un jugador, sin sus peticiones
// y con la vida de todos en porcentaje (el jugador ve la suya en puntos exactos).
const HP_FIELD: Record<string, number> = { switch: 4, drag: 4, replace: 4, "-damage": 3, "-heal": 3, "-sethp": 3 };

function publicHp(cond: string): string {
  const m = /^(\d+)\/(\d+)(.*)$/.exec(cond);
  if (!m) return cond;
  const cur = Number(m[1]), max = Number(m[2]);
  if (!max) return cond;
  return `${cur > 0 ? Math.max(1, Math.round((cur * 100) / max)) : 0}/100${m[3]}`;
}

export function publicLog(log: string): string {
  return log.split("\n").filter((l) => !l.startsWith("|request|") && !l.startsWith("|t:|") && !l.startsWith("#")).map((line) => {
    if (!line.startsWith("|")) return line;
    const parts = line.split("|");
    const i = HP_FIELD[parts[1]];
    if (i !== undefined && parts[i] !== undefined) parts[i] = publicHp(parts[i]);
    return parts.join("|");
  }).join("\n");
}
