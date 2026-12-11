// Poke KBT · src/lib/nuzlocke.ts
// Tipos y límites de las salas de Nuzlocke, compartidos entre servidor y navegador.

export type Place = "team" | "box" | "dead";
export type Room = {
  id: string; code: string; name: string; game: string; challenge: string; rules: string;
  lives: number | null; max_players: number; status: "active" | "finished"; owner_id: string;
  created_at: string; updated_at: string;
};
export type Player = { room_id: string; member_id: string; lives: number | null; badges: number; status: "playing" | "out" | "won"; joined_at: string };
export type Mon = {
  id: string; room_id: string; member_id: string; species: number; nickname: string; route: string;
  level: number | null; place: Place; death_note: string; created_at: string; updated_at: string;
};
export type RoomEvent = { id: number | string; room_id: string; member_id: string | null; kind: string; text: string; created_at: string };
export type MiniProfile = { id: string; display_name: string; avatar_pokemon: number | null; favorite_pokemon: number | null; avatar_v: number | null; tag_text: string | null; tag_color: string | null };
export type RoomSummary = Room & { players: number; mine: boolean; owner: string };
export type RoomState = { room: Room; players: (Player & { profile: MiniProfile | null })[]; mons: Mon[]; events: RoomEvent[]; me: string };

export const CHALLENGE_NAME: Record<string, string> = {
  nuzlocke: "Nuzlocke", hardcore: "Nuzlocke Hardcore", soullink: "Soul Link", randomlocke: "Randomlocke",
  monotype: "Monotipo", genlocke: "Genlocke", otro: "Otro reto",
};
export const PLACE_NAME: Record<Place, string> = { team: "Equipo", box: "Caja", dead: "Cementerio" };
export const PLAYER_STATUS: Record<Player["status"], string> = { playing: "Jugando", out: "Eliminado", won: "¡Ha ganado!" };

export const LIMITS = { name: 40, game: 40, rules: 2000, nickname: 16, route: 40, note: 120, maxPlayers: 12, maxLives: 30, maxBadges: 16, teamSize: 6, monsPerPlayer: 300 };
export const POLL_MS = 6000;
