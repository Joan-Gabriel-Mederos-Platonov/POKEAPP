// Poke KBT · src/lib/profile.ts
// Tipos y reglas del perfil de miembro, compartidos entre servidor y navegador.

/** Lo que cualquiera con sesión puede ver de un miembro (nunca contraseñas ni códigos). */
export type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  favorite_pokemon: number | null;
  favorite_type: string | null;
  avatar_pokemon: number | null;
  avatar_v: number | null;
  tag_text: string | null;
  tag_color: string | null;
  dream_team: number[];
  theme: string | null;
  created_at: string;
};

export const PUBLIC_COLUMNS = "id, username, display_name, bio, favorite_pokemon, favorite_type, avatar_pokemon, avatar_v, tag_text, tag_color, dream_team, theme, created_at";

export const TAG_COLORS = ["#ff5a4e", "#ffd447", "#2ee6d6", "#8b5cf6", "#5aa9ff", "#5fd38d", "#f59e3b", "#f472b6", "#e5e7eb", "#334155"];
export const BIO_MAX = 60;
export const TAG_MAX = 6;
export const NAME_MAX = 24;

// Etiqueta: letras, números, espacio y - _ . ! ? + * # @ ♥ ★
const TAG_ALLOWED = /^[\p{L}\p{N} \-_.!?+*#@♥★]+$/u;
const BAD_WORDS = ["puta", "puto", "mierda", "joder", "polla", "coño", "nazi", "hitler", "maricon", "subnormal", "retrasado", "zorra", "fuck", "shit", "bitch", "nigga", "nigger"];

const clean = (s: string) => s.normalize("NFKC").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
const isOffensive = (s: string) => {
  const flat = s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zñ0-9]/g, "");
  return BAD_WORDS.some((w) => flat.includes(w.normalize("NFD").replace(/[̀-ͯ]/g, "")));
};

export function sanitizeTag(text: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  if (text === null || text === undefined || text === "") return { ok: true, value: null };
  if (typeof text !== "string") return { ok: false, error: "Etiqueta no válida." };
  const v = clean(text).toUpperCase();
  if (!v) return { ok: true, value: null };
  if ([...v].length > TAG_MAX) return { ok: false, error: `La etiqueta tiene como máximo ${TAG_MAX} caracteres.` };
  if (!TAG_ALLOWED.test(v)) return { ok: false, error: "La etiqueta solo admite letras, números, espacio y - _ . ! ? + * # @ ♥ ★" };
  if (isOffensive(v)) return { ok: false, error: "Esa etiqueta no está permitida." };
  return { ok: true, value: v };
}

export function sanitizeBio(text: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  if (typeof text !== "string") return { ok: true, value: null };
  const v = clean(text).slice(0, BIO_MAX);
  if (v && isOffensive(v)) return { ok: false, error: "Tu frase contiene palabras no permitidas." };
  return { ok: true, value: v || null };
}

export function sanitizeName(text: unknown): string | null {
  if (typeof text !== "string") return null;
  const v = clean(text).slice(0, NAME_MAX);
  return v && !isOffensive(v) ? v : null;
}

export const validColor = (c: unknown): c is string => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);
export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
