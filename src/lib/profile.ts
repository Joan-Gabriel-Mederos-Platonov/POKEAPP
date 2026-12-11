export type Profile = {
  id: string;
  username: string;
  display_name: string;
  phrase: string | null;
  favorite_pokemon: number | null;
  favorite_type: string | null;
  avatar_url: string | null;
  avatar_pokemon: number | null;
  tag_text: string | null;
  tag_color: string | null;
  dream_team: number[];
  is_admin: boolean;
  created_at: string;
};

export const TAG_COLORS = ["#c9a45c", "#2ee6d6", "#f0525f", "#8b5cf6", "#5aa9ff", "#5fd38d", "#f59e3b", "#f472b6", "#e5e7eb", "#334155"];
export const PHRASE_MAX = 60;
export const TAG_MAX = 6;
