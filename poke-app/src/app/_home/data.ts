// Poke KBT · src/app/_home/data.ts
// Datos de las vistas previas de la portada. Lo "del día" cambia cada día (hora de España) y es igual para todos.
// Lo que viene de Supabase va protegido: si una tabla aún no existe, esa vista previa sale vacía y la portada sigue.
import { db } from "@/lib/supabase";
import { INDEX } from "@/lib/pokedex-server";
import { MOVES } from "@/lib/moves-server";
import { REGIONS } from "@/lib/regions";
import { HACKROMS } from "@/lib/hackroms";
import { CHALLENGES } from "@/lib/challenges";
import { EFFICACY, TYPES, type TypeId } from "@/lib/pokemon";
import { tierList } from "@/lib/competitive-server";
import { weekId } from "@/lib/trivia";
import { importTeam } from "@/lib/teams";
import itemsData from "@/data/items.json";
import type { Item } from "@/lib/moves";

const ITEMS = itemsData as Item[];
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());

function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const pick = <T,>(arr: T[], r: () => number) => arr[Math.floor(r() * arr.length)];
function pickN<T>(arr: T[], n: number, r: () => number) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

async function safe<T>(fn: () => PromiseLike<{ data: T | null; error: unknown; count?: number | null }>) {
  try {
    const res = await fn();
    if (res.error) return null;
    return res;
  } catch { return null; }
}

export function dailyPicks() {
  const r = seeded(today());
  const species = INDEX.filter((p) => !p.form && !p.mega);
  const ou = tierList().filter((t) => t.tier === "OU");
  const type = pick(TYPES, r).id;
  const strong = TYPES.filter((t) => EFFICACY[type][t.id] === 2).map((t) => t.id);
  const weak = TYPES.filter((t) => EFFICACY[t.id][type] === 2).map((t) => t.id);
  const goodItems = ITEMS.filter((i) => ["Objetos equipables", "Bayas", "Poké Balls", "Megapiedras", "Objetos de combate"].includes(i.cat) || i.cost > 0);
  return {
    pokemon: pick(species, r),
    strip: pickN(species, 6, r),
    region: pick(REGIONS, r),
    type, strong: strong as TypeId[], weak: weak as TypeId[],
    move: pick(MOVES.filter((m) => m.power || m.cat === "estado"), r),
    item: pick(goodItems.length ? goodItems : ITEMS, r),
    ou: pickN(ou, 6, r),
    hackroms: pickN(HACKROMS, 3, r),
    challenges: pickN(CHALLENGES, 3, r),
    silhouettes: pickN(species, 6, r),
  };
}

export async function memberPreviews(memberId: string) {
  const week = weekId();
  const [teams, open, mine, rooms, myRooms, trivia, triviaWeek, guess] = await Promise.all([
    safe(() => db().from("teams").select("name, data", { count: "exact" }).eq("member_id", memberId).order("updated_at", { ascending: false }).limit(1)),
    safe(() => db().from("battles").select("id", { count: "exact", head: true }).eq("status", "waiting")),
    safe(() => db().from("battles").select("id", { count: "exact", head: true }).or(`p1_id.eq.${memberId},p2_id.eq.${memberId}`).eq("status", "active")),
    safe(() => db().from("nuz_rooms").select("id", { count: "exact", head: true }).eq("status", "active")),
    safe(() => db().from("nuz_players").select("room_id", { count: "exact", head: true }).eq("member_id", memberId)),
    safe(() => db().from("trivia_answers").select("score").eq("member_id", memberId).eq("week", week).maybeSingle()),
    safe(() => db().from("trivia_answers").select("member_id", { count: "exact", head: true }).eq("week", week)),
    safe(() => db().from("guess_progress").select("found").eq("member_id", memberId).maybeSingle()),
  ]);
  const team = (teams?.data as { name: string; data: string }[] | null)?.[0];
  const found = ((guess?.data as { found: string } | null)?.found ?? "").split(",").filter(Boolean).length;
  return {
    teams: teams ? { count: teams.count ?? 0, name: team?.name ?? "", sprites: team ? importTeam(team.data).sets.map((s) => s.species).filter(Boolean).slice(0, 6) : [] } : null,
    battles: open ? { open: open.count ?? 0, mine: mine?.count ?? 0 } : null,
    nuzlocke: rooms ? { active: rooms.count ?? 0, mine: myRooms?.count ?? 0 } : null,
    trivia: trivia ? { score: (trivia.data as { score: number } | null)?.score ?? null, players: triviaWeek?.count ?? 0 } : null,
    guess: guess ? { found } : null,
  };
}
