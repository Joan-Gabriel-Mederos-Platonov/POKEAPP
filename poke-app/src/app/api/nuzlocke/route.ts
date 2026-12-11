// Poke KBT · src/app/api/nuzlocke/route.ts
// Salas de Nuzlocke: crear, unirse, apuntar capturas y muertes, medallas y estado en directo.
// Solo para miembros con sesión. Todo pasa por el servidor (RLS sin políticas).
import { randomInt } from "node:crypto";
import { db, isMissingTable } from "@/lib/supabase";
import { memberFromRequest } from "@/lib/auth";
import { ok, fail, readJson, serverError } from "@/lib/api";
import { CHALLENGE_NAME, LIMITS, PLACE_NAME, type Mon, type Place, type Player, type Room } from "@/lib/nuzlocke";
import index from "@/data/pokedex-index.json";

export const dynamic = "force-dynamic";

const NAMES = new Map((index as { id: number; name: string }[]).map((p) => [p.id, p.name]));
const MISSING = "Falta ejecutar el SQL de las salas (poke-app/supabase/migrations/0006_nuzlocke.sql) en Supabase > SQL Editor.";
const NOT_FOUND = "Esa sala no existe.";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const PLACES: Place[] = ["team", "box", "dead"];

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, (c) => (c === "\n" ? c : " ")).trim().slice(0, max) : "");
const line = (v: unknown, max: number) => str(v, max).replace(/\s+/g, " ");
const intIn = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};
const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const monLabel = (m: Pick<Mon, "species" | "nickname">) => {
  const species = NAMES.get(m.species) ?? "Pokémon";
  return m.nickname && m.nickname !== species ? `${m.nickname} (${species})` : species;
};
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");

async function getRoom(id: unknown): Promise<Room | null> {
  if (!uuid(id)) return null;
  const { data, error } = await db().from("nuz_rooms").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Room | null;
}
async function getPlayer(roomId: string, memberId: string): Promise<Player | null> {
  const { data, error } = await db().from("nuz_players").select("*").eq("room_id", roomId).eq("member_id", memberId).maybeSingle();
  if (error) throw error;
  return data as Player | null;
}
async function log(roomId: string, memberId: string | null, kind: string, text: string) {
  await db().from("nuz_events").insert({ room_id: roomId, member_id: memberId, kind, text });
  await db().from("nuz_rooms").update({ updated_at: new Date().toISOString() }).eq("id", roomId);
}
async function teamCount(roomId: string, memberId: string, exceptId?: string) {
  const { data, error } = await db().from("nuz_mons").select("id").eq("room_id", roomId).eq("member_id", memberId).eq("place", "team");
  if (error) throw error;
  return (data ?? []).filter((r) => r.id !== exceptId).length;
}

/** Cambia las vidas del jugador al morir (-1) o revivir (+1) un Pokémon, y lo elimina si llega a 0. */
async function adjustLives(room: Room, memberId: string, name: string, delta: -1 | 1) {
  if (room.lives == null) return;
  const p = await getPlayer(room.id, memberId);
  if (!p) return;
  const lives = Math.max(0, Math.min(room.lives, (p.lives ?? room.lives) + delta));
  const status = lives === 0 ? "out" : p.status === "out" ? "playing" : p.status;
  await db().from("nuz_players").update({ lives, status }).eq("room_id", room.id).eq("member_id", memberId);
  if (status === "out" && p.status !== "out") await log(room.id, memberId, "out", `${name} se ha quedado sin vidas y está eliminado.`);
}

export async function POST(req: Request) {
  try {
    const me = await memberFromRequest(req);
    if (!me) return fail("Inicia sesión para usar las salas.", 401);
    const body = await readJson(req);
    const action = body.action;
    const name = me.display_name;

    // --- Lista de salas -----------------------------------------------------
    if (action === "list") {
      const [{ data: rooms, error }, { data: players, error: e2 }] = await Promise.all([
        db().from("nuz_rooms").select("*").order("updated_at", { ascending: false }),
        db().from("nuz_players").select("room_id, member_id"),
      ]);
      if (error || e2) throw error ?? e2;
      const ownerIds = [...new Set((rooms ?? []).map((r) => r.owner_id))];
      const { data: owners } = ownerIds.length ? await db().from("members").select("id, display_name").in("id", ownerIds) : { data: [] };
      const ownerName = new Map((owners ?? []).map((o) => [o.id, o.display_name]));
      return ok({
        rooms: (rooms ?? []).map((r) => ({
          ...r,
          players: (players ?? []).filter((p) => p.room_id === r.id).length,
          mine: (players ?? []).some((p) => p.room_id === r.id && p.member_id === me.id),
          owner: ownerName.get(r.owner_id) ?? "—",
        })),
      });
    }

    // --- Crear sala ---------------------------------------------------------
    if (action === "create") {
      const roomName = line(body.name, LIMITS.name);
      if (roomName.length < 3) return fail("Pon un nombre de al menos 3 letras.");
      const challenge = typeof body.challenge === "string" && body.challenge in CHALLENGE_NAME ? body.challenge : "nuzlocke";
      const lives = body.lives === null || body.lives === "" || body.lives === undefined ? null : intIn(body.lives, 1, LIMITS.maxLives);
      if (body.lives && lives === null) return fail(`Las vidas deben ser un número del 1 al ${LIMITS.maxLives}.`);
      const maxPlayers = intIn(body.max_players, 1, LIMITS.maxPlayers) ?? 8;
      let room: Room | null = null;
      for (let i = 0; i < 5 && !room; i++) {
        const { data, error } = await db().from("nuz_rooms").insert({
          code: newCode(), name: roomName, game: line(body.game, LIMITS.game), challenge, rules: str(body.rules, LIMITS.rules),
          lives, max_players: maxPlayers, owner_id: me.id,
        }).select("*").single();
        if (error && error.code !== "23505") throw error;
        room = data as Room | null;
      }
      if (!room) return fail("No se pudo crear la sala. Inténtalo de nuevo.");
      await db().from("nuz_players").insert({ room_id: room.id, member_id: me.id, lives });
      await log(room.id, me.id, "create", `${name} ha creado la sala.`);
      return ok({ id: room.id });
    }

    // --- Unirse (por id o por código) ---------------------------------------
    if (action === "join") {
      let room: Room | null = null;
      if (typeof body.code === "string" && body.code.trim()) {
        const code = body.code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
        const { data, error } = await db().from("nuz_rooms").select("*").eq("code", code).maybeSingle();
        if (error) throw error;
        room = data as Room | null;
        if (!room) return fail("No hay ninguna sala con ese código.");
      } else {
        room = await getRoom(body.room_id);
        if (!room) return fail(NOT_FOUND, 404);
      }
      if (await getPlayer(room.id, me.id)) return ok({ id: room.id });
      if (room.status !== "active") return fail("Esta sala ya ha terminado.");
      const { data: count } = await db().from("nuz_players").select("member_id").eq("room_id", room.id);
      if ((count ?? []).length >= room.max_players) return fail("La sala está llena.");
      const { error } = await db().from("nuz_players").insert({ room_id: room.id, member_id: me.id, lives: room.lives });
      if (error && error.code !== "23505") throw error;
      await log(room.id, me.id, "join", `${name} se ha unido a la sala.`);
      return ok({ id: room.id });
    }

    // --- Estado completo de una sala (se pide cada pocos segundos) ----------
    if (action === "state") {
      const room = await getRoom(body.room_id);
      if (!room) return fail(NOT_FOUND, 404);
      const [{ data: players, error: e1 }, { data: mons, error: e2 }, { data: events, error: e3 }] = await Promise.all([
        db().from("nuz_players").select("*").eq("room_id", room.id).order("joined_at"),
        db().from("nuz_mons").select("*").eq("room_id", room.id).order("created_at"),
        db().from("nuz_events").select("*").eq("room_id", room.id).order("id", { ascending: false }).limit(60),
      ]);
      if (e1 || e2 || e3) throw e1 ?? e2 ?? e3;
      const ids = (players ?? []).map((p) => p.member_id);
      const { data: profiles } = ids.length
        ? await db().from("members").select("id, display_name, avatar_pokemon, favorite_pokemon, avatar_v, tag_text, tag_color").in("id", ids)
        : { data: [] };
      const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
      return ok({ room, players: (players ?? []).map((p) => ({ ...p, profile: byId.get(p.member_id) ?? null })), mons: mons ?? [], events: events ?? [], me: me.id });
    }

    // A partir de aquí todo es dentro de una sala de la que formas parte
    const room = await getRoom(body.room_id);
    if (!room) return fail(NOT_FOUND, 404);
    const player = await getPlayer(room.id, me.id);
    const isOwner = room.owner_id === me.id;
    if (!player && !isOwner) return fail("No estás en esta sala.", 403);
    const finished = room.status !== "active";

    if (action === "leave") {
      if (isOwner) return fail("Eres quien creó la sala: puedes cerrarla o borrarla, pero no salir.");
      await db().from("nuz_mons").delete().eq("room_id", room.id).eq("member_id", me.id);
      await db().from("nuz_players").delete().eq("room_id", room.id).eq("member_id", me.id);
      await log(room.id, me.id, "leave", `${name} ha salido de la sala.`);
      return ok();
    }

    // --- Capturas -----------------------------------------------------------
    if (action === "add_mon") {
      if (finished) return fail("La sala ha terminado.");
      if (!player) return fail("No estás en esta sala.", 403);
      const species = intIn(body.species, 1, 100000);
      if (!species || !NAMES.has(species)) return fail("Elige un Pokémon de la lista.");
      const { data: mine } = await db().from("nuz_mons").select("id").eq("room_id", room.id).eq("member_id", me.id);
      if ((mine ?? []).length >= LIMITS.monsPerPlayer) return fail("Has llegado al máximo de Pokémon en esta sala.");
      let place: Place = PLACES.includes(body.place as Place) ? (body.place as Place) : "team";
      if (place === "team" && (await teamCount(room.id, me.id)) >= LIMITS.teamSize) place = "box";
      const mon = { room_id: room.id, member_id: me.id, species, nickname: line(body.nickname, LIMITS.nickname), route: line(body.route, LIMITS.route), level: intIn(body.level, 1, 100), place };
      const { error } = await db().from("nuz_mons").insert(mon);
      if (error) throw error;
      await log(room.id, me.id, "catch", `${name} ha capturado a ${monLabel(mon)}${mon.route ? ` en ${mon.route}` : ""}.`);
      if (place === "dead") await adjustLives(room, me.id, name, -1);
      return ok({ place });
    }

    if (action === "update_mon" || action === "delete_mon") {
      if (finished) return fail("La sala ha terminado.");
      if (!uuid(body.id)) return fail("Falta el Pokémon.");
      const { data, error } = await db().from("nuz_mons").select("*").eq("id", body.id).eq("room_id", room.id).maybeSingle();
      if (error) throw error;
      const mon = data as Mon | null;
      if (!mon) return fail("Ese Pokémon ya no existe.", 404);
      if (mon.member_id !== me.id) return fail("Solo puedes cambiar tus propios Pokémon.", 403);

      if (action === "delete_mon") {
        await db().from("nuz_mons").delete().eq("id", mon.id);
        if (mon.place === "dead") await adjustLives(room, me.id, name, 1);
        return ok();
      }

      const patch: Partial<Mon> = { updated_at: new Date().toISOString() };
      if (body.nickname !== undefined) patch.nickname = line(body.nickname, LIMITS.nickname);
      if (body.route !== undefined) patch.route = line(body.route, LIMITS.route);
      if (body.level !== undefined) patch.level = intIn(body.level, 1, 100);
      if (body.death_note !== undefined) patch.death_note = line(body.death_note, LIMITS.note);
      if (body.species !== undefined) {
        const s = intIn(body.species, 1, 100000);
        if (!s || !NAMES.has(s)) return fail("Elige un Pokémon de la lista.");
        if (s !== mon.species) patch.species = s; // al evolucionar
      }
      const to = body.place as Place | undefined;
      if (to !== undefined && !PLACES.includes(to)) return fail("Lugar no válido.");
      if (to && to !== mon.place) {
        if (to === "team" && (await teamCount(room.id, me.id, mon.id)) >= LIMITS.teamSize) return fail("Tu equipo ya tiene 6 Pokémon. Manda uno a la caja primero.");
        patch.place = to;
      }
      const { error: e2 } = await db().from("nuz_mons").update(patch).eq("id", mon.id);
      if (e2) throw e2;
      const label = monLabel({ species: patch.species ?? mon.species, nickname: patch.nickname ?? mon.nickname });

      if (patch.species) await log(room.id, me.id, "evolve", `${monLabel(mon)} de ${name} ha evolucionado a ${NAMES.get(patch.species)}.`);
      if (patch.place === "dead") {
        await log(room.id, me.id, "death", `💀 ${label} de ${name} ha caído${patch.death_note ? `: ${patch.death_note}` : "."}`);
        await adjustLives(room, me.id, name, -1);
        // Soul Link: muere también la pareja de la misma ruta de los demás jugadores
        const route = (patch.route ?? mon.route).toLowerCase();
        if (room.challenge === "soullink" && route) {
          const { data: others } = await db().from("nuz_mons").select("*").eq("room_id", room.id);
          for (const o of (others ?? []) as Mon[]) {
            if (o.member_id === me.id || o.place === "dead" || o.route.toLowerCase() !== route) continue;
            await db().from("nuz_mons").update({ place: "dead", death_note: `Vinculado con ${label}`, updated_at: new Date().toISOString() }).eq("id", o.id);
            const { data: owner } = await db().from("members").select("display_name").eq("id", o.member_id).maybeSingle();
            const ownerName = owner?.display_name ?? "otro jugador";
            await log(room.id, o.member_id, "death", `🔗 ${monLabel(o)} de ${ownerName} cae con su pareja vinculada.`);
            await adjustLives(room, o.member_id, ownerName, -1);
          }
        }
      } else if (mon.place === "dead" && patch.place) {
        await log(room.id, me.id, "revive", `${label} de ${name} vuelve del cementerio (${PLACE_NAME[patch.place]}).`);
        await adjustLives(room, me.id, name, 1);
      } else if (!patch.species) {
        await db().from("nuz_rooms").update({ updated_at: new Date().toISOString() }).eq("id", room.id);
      }
      return ok();
    }

    // --- Medallas y estado del jugador --------------------------------------
    if (action === "player") {
      if (finished) return fail("La sala ha terminado.");
      if (!player) return fail("No estás en esta sala.", 403);
      const patch: Partial<Player> = {};
      const badges = body.badges !== undefined ? intIn(body.badges, 0, LIMITS.maxBadges) : null;
      if (badges !== null && badges !== player.badges) patch.badges = badges;
      if (body.status === "won" || body.status === "playing" || body.status === "out") patch.status = body.status;
      if (!Object.keys(patch).length) return ok();
      await db().from("nuz_players").update(patch).eq("room_id", room.id).eq("member_id", me.id);
      if (patch.badges !== undefined && patch.badges > player.badges) await log(room.id, me.id, "badge", `🏅 ${name} ya tiene ${patch.badges} ${patch.badges === 1 ? "medalla" : "medallas"}.`);
      if (patch.status === "won" && player.status !== "won") await log(room.id, me.id, "won", `🏆 ¡${name} ha completado el reto!`);
      if (patch.status === "out" && player.status !== "out") await log(room.id, me.id, "out", `${name} se rinde y queda eliminado.`);
      if (patch.status === "playing" && player.status !== "playing") await log(room.id, me.id, "back", `${name} vuelve a la partida.`);
      return ok();
    }

    // --- Solo quien creó la sala --------------------------------------------
    if (action === "room_update" || action === "kick" || action === "delete_room") {
      if (!isOwner) return fail("Solo quien creó la sala puede hacer esto.", 403);
      if (action === "delete_room") {
        if (body.confirm !== room.name) return fail("Escribe el nombre exacto de la sala para borrarla.");
        await db().from("nuz_rooms").delete().eq("id", room.id);
        return ok();
      }
      if (action === "kick") {
        if (!uuid(body.member_id) || body.member_id === me.id) return fail("Jugador no válido.");
        await db().from("nuz_mons").delete().eq("room_id", room.id).eq("member_id", body.member_id);
        await db().from("nuz_players").delete().eq("room_id", room.id).eq("member_id", body.member_id);
        await log(room.id, me.id, "kick", `${name} ha sacado a un jugador de la sala.`);
        return ok();
      }
      const patch: Partial<Room> = { updated_at: new Date().toISOString() };
      if (body.name !== undefined) { const n = line(body.name, LIMITS.name); if (n.length < 3) return fail("Pon un nombre de al menos 3 letras."); patch.name = n; }
      if (body.game !== undefined) patch.game = line(body.game, LIMITS.game);
      if (body.rules !== undefined) patch.rules = str(body.rules, LIMITS.rules);
      if (body.status === "finished" || body.status === "active") patch.status = body.status;
      await db().from("nuz_rooms").update(patch).eq("id", room.id);
      if (patch.status && patch.status !== room.status) await log(room.id, me.id, patch.status === "finished" ? "finish" : "reopen", patch.status === "finished" ? `🏁 ${name} ha cerrado la sala.` : `${name} ha reabierto la sala.`);
      return ok();
    }

    return fail("Acción no válida.");
  } catch (e) {
    if (isMissingTable(e as { code?: string })) return fail(MISSING, 500);
    return serverError(e, "nuzlocke");
  }
}
