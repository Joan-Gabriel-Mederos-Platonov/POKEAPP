// Prueba de ida y vuelta de equipos: 6 Pokémon con 4 movimientos → texto de Showdown → leer.
// Uso: npx tsx scripts/test-teams.ts
import { exportTeam, importTeam, emptySet, SD, TEAM_LIMITS } from "../src/lib/teams";
import index from "../src/data/pokedex-index.json";

const ids = Object.keys(SD.species).map(Number), mv = Object.keys(SD.moves), it = Object.keys(SD.items);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
let bad = 0, maxLen = 0;
for (let n = 0; n < 2000; n++) {
  const sets = Array.from({ length: 6 }, () => {
    const s = emptySet(pick(ids));
    s.moves = [pick(mv), pick(mv), pick(mv), pick(mv)]; s.item = pick(it); s.evs = [252, 4, 0, 0, 0, 252]; s.nature = "adamant";
    return s;
  });
  const txt = exportTeam(sets); maxLen = Math.max(maxLen, txt.length);
  const back = importTeam(txt);
  if (back.sets.length !== 6 || back.sets.some((s, i) => s.species !== sets[i].species || s.moves.join() !== sets[i].moves.join())) bad++;
}
const noSd = (index as { id: number }[]).filter((p) => !SD.species[String(p.id)]).length;
console.log(`ida y vuelta: ${bad} fallos de 2000 · texto máximo ${maxLen} de ${TEAM_LIMITS.data} · Pokémon del buscador sin datos de Showdown: ${noSd} (el teambuilder ya no los ofrece)`);
process.exit(bad ? 1 : 0);
