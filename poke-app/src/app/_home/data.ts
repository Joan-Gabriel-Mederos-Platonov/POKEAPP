// Poke KBT · src/app/_home/data.ts
// Datos de las vistas previas de la portada. Lo "del día" cambia cada día (hora de España) y es igual para todos.
// Lo que viene de Supabase va protegido: si una tabla aún no existe, esa vista previa sale vacía y la portada sigue.
import { db } from "@/lib/supabase";
import { cached } from "@/lib/ttl-cache";
import { INDEX } from "@/lib/pokedex-server";
import { MOVES } from "@/lib/moves-server";
import { REGIONS } from "@/lib/regions";
import { HACKROMS } from "@/lib/hackroms";
import { CHALLENGES } from "@/lib/challenges";
import { EFFICACY, TYPES, type TypeId } from "@/lib/pokemon";
import { tierList } from "@/lib/competitive-server";
import { weekId } from "@/lib/trivia";
import { importTeam } from "@/lib/teams";
import abilitiesData from "@/data/abilities.json";
import itemsData from "@/data/items.json";
import type { Item } from "@/lib/moves";

const ABILITIES = (abilitiesData as { name: string; text: string; normal: number[] }[]).filter((a) => a.text);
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
    ability: pick(ABILITIES, r),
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

/** Vistas previas de la comunidad (para cualquier miembro): ranking, torneos, equipos compartidos y calendario. */
export function communityPreviews() {
  // Caché de 60 s: la consulta del ranking trae hasta 3000 combates y la portada la pide en cada visita
  return cached("home-community", 60_000, loadCommunityPreviews);
}

async function loadCommunityPreviews() {
  const nowIso = new Date().toISOString();
  const [results, tours, shares, shareCount, next, upcoming, triviaTop, tradeRows, tradeCount] = await Promise.all([
    safe(() => db().from("battle_results").select("p1_id, p2_id, winner_id").order("finished_at", { ascending: false }).limit(3000)),
    safe(() => db().from("tournaments").select("name, status").in("status", ["open", "active"]).order("created_at", { ascending: false }).limit(20)),
    safe(() => db().from("team_shares").select("name, data, member_id").order("created_at", { ascending: false }).limit(1)),
    safe(() => db().from("team_shares").select("id", { count: "exact", head: true })),
    safe(() => db().from("events").select("title, kind, starts_at").gte("starts_at", nowIso).order("starts_at").limit(1)),
    safe(() => db().from("events").select("id", { count: "exact", head: true }).gte("starts_at", nowIso)),
    safe(() => db().from("trivia_answers").select("member_id, score").eq("week", weekId()).order("score", { ascending: false }).limit(1)),
    safe(() => db().from("trades").select("kind, pokemon").eq("status", "open").order("created_at", { ascending: false }).limit(3)),
    safe(() => db().from("trades").select("id", { count: "exact", head: true }).eq("status", "open")),
  ]);
  const rows = (results?.data as { p1_id: string; p2_id: string; winner_id: string | null }[] | null) ?? [];
  const wins = new Map<string, { w: number; n: number }>();
  for (const r of rows) for (const id of [r.p1_id, r.p2_id]) {
    const e = wins.get(id) ?? { w: 0, n: 0 };
    e.n++; if (r.winner_id === id) e.w++;
    wins.set(id, e);
  }
  const top = [...wins.entries()].sort((a, b) => b[1].w - a[1].w || a[1].n - b[1].n).slice(0, 3);
  const share = (shares?.data as { name: string; data: string; member_id: string }[] | null)?.[0];
  const tt = (triviaTop?.data as { member_id: string; score: number }[] | null)?.[0];
  const ids = [...new Set([...top.map(([id]) => id), ...(share ? [share.member_id] : []), ...(tt ? [tt.member_id] : [])])];
  const names = new Map<string, string>();
  if (ids.length) {
    const m = await safe(() => db().from("members").select("id, display_name").in("id", ids));
    for (const r of (m?.data as { id: string; display_name: string }[] | null) ?? []) names.set(r.id, r.display_name);
  }
  const t = (tours?.data as { name: string; status: string }[] | null) ?? [];
  const ev = (next?.data as { title: string; kind: string; starts_at: string }[] | null)?.[0];
  return {
    triviaLeader: tt ? { name: names.get(tt.member_id) ?? "—", score: tt.score } : null,
    ranking: results ? { total: rows.length, top: top.map(([id, e]) => ({ name: names.get(id) ?? "—", w: e.w, n: e.n })) } : null,
    torneos: tours ? { open: t.filter((x) => x.status === "open").length, active: t.filter((x) => x.status === "active").length, last: t[0]?.name ?? "" } : null,
    shares: shares ? { count: shareCount?.count ?? 0, name: share?.name ?? "", by: share ? names.get(share.member_id) ?? "" : "", sprites: share ? importTeam(share.data).sets.map((x) => x.species).filter(Boolean).slice(0, 6) : [] } : null,
    trades: tradeRows ? { count: tradeCount?.count ?? 0, last: (tradeRows.data as { kind: string; pokemon: number }[] | null) ?? [] } : null,
    calendar: next ? { count: upcoming?.count ?? 0, title: ev?.title ?? "", kind: ev?.kind ?? "", at: ev?.starts_at ?? "" } : null,
  };
}

export async function memberPreviews(memberId: string) {
  const week = weekId();
  const [teams, open, mine, rooms, myRooms, trivia, triviaWeek, guess, dex, hunts, quiz] = await Promise.all([
    safe(() => db().from("teams").select("name, data", { count: "exact" }).eq("member_id", memberId).order("updated_at", { ascending: false }).limit(1)),
    safe(() => db().from("battles").select("id", { count: "exact", head: true }).eq("status", "waiting")),
    safe(() => db().from("battles").select("id", { count: "exact", head: true }).or(`p1_id.eq.${memberId},p2_id.eq.${memberId}`).eq("status", "active")),
    safe(() => db().from("nuz_rooms").select("id", { count: "exact", head: true }).eq("status", "active")),
    safe(() => db().from("nuz_players").select("room_id", { count: "exact", head: true }).eq("member_id", memberId)),
    safe(() => db().from("trivia_answers").select("score").eq("member_id", memberId).eq("week", week).maybeSingle()),
    safe(() => db().from("trivia_answers").select("member_id", { count: "exact", head: true }).eq("week", week)),
    safe(() => db().from("guess_progress").select("found").eq("member_id", memberId).maybeSingle()),
    safe(() => db().from("dex_progress").select("seen, caught").eq("member_id", memberId).maybeSingle()),
    safe(() => db().from("shiny_hunts").select("pokemon, count, found_at").eq("member_id", memberId).order("updated_at", { ascending: false }).limit(40)),
    safe(() => db().from("quiz_runs").select("score, mode").eq("member_id", memberId).order("created_at", { ascending: false }).limit(30)),
  ]);
  const hs = (hunts?.data as { pokemon: number; count: number; found_at: string | null }[] | null) ?? [];
  const qs = (quiz?.data as { score: number; mode: string }[] | null) ?? [];
  const team = (teams?.data as { name: string; data: string }[] | null)?.[0];
  const found = ((guess?.data as { found: string } | null)?.found ?? "").split(",").filter(Boolean).length;
  return {
    teams: teams ? { count: teams.count ?? 0, name: team?.name ?? "", sprites: team ? importTeam(team.data).sets.map((s) => s.species).filter(Boolean).slice(0, 6) : [] } : null,
    battles: open ? { open: open.count ?? 0, mine: mine?.count ?? 0 } : null,
    nuzlocke: rooms ? { active: rooms.count ?? 0, mine: myRooms?.count ?? 0 } : null,
    trivia: trivia ? { score: (trivia.data as { score: number } | null)?.score ?? null, players: triviaWeek?.count ?? 0 } : null,
    guess: guess ? { found } : null,
    shiny: hunts ? { active: hs.filter((h) => !h.found_at).slice(0, 3), found: hs.filter((h) => h.found_at).length, encounters: hs.reduce((a, h) => a + h.count, 0) } : null,
    quiz: quiz ? { runs: qs.length, best: qs.reduce((a, r) => Math.max(a, r.score), 0), last: qs[0]?.score ?? null } : null,
    dex: dex ? { seen: ((dex.data as { seen: string } | null)?.seen ?? "").split(",").filter(Boolean).length, caught: ((dex.data as { caught: string } | null)?.caught ?? "").split(",").filter(Boolean).length } : null,
  };
}
