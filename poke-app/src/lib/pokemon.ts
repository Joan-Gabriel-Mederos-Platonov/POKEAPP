import typesData from "@/data/types.json";

export type TypeId =
  | "normal" | "fighting" | "flying" | "poison" | "ground" | "rock" | "bug" | "ghost" | "steel"
  | "fire" | "water" | "grass" | "electric" | "psychic" | "ice" | "dragon" | "dark" | "fairy";

export type PokemonIndexEntry = {
  id: number; dex: number; slug: string; name: string; types: TypeId[]; gen: number; bst: number;
  form?: boolean; mega?: boolean; legendary?: boolean; mythical?: boolean;
};

export type PokemonDetail = PokemonIndexEntry & {
  nameEn: string; speciesName: string; genus: string; description: string;
  height: number; weight: number;
  stats: { hp: number; atk: number; def: number; spa: number; spd: number; spe: number };
  abilities: { id: string; name: string; hidden: boolean; slot: number; text: string }[];
  captureRate: number; genderRate: number; baby: boolean;
  evolution: { dex: number; name: string; from: number | null; how: string | null }[];
  forms: { id: number; name: string }[];
};

export const TYPES = typesData.types as { id: TypeId; name: string }[];
export const EFFICACY = typesData.efficacy as Record<TypeId, Record<TypeId, number>>;
export const TYPE_NAME = Object.fromEntries(TYPES.map((t) => [t.id, t.name])) as Record<TypeId, string>;

export const TYPE_COLOR: Record<TypeId, string> = {
  normal: "#9fa19f", fighting: "#ff8000", flying: "#81b9ef", poison: "#9141cb", ground: "#915121",
  rock: "#afa981", bug: "#91a119", ghost: "#704170", steel: "#60a1b8", fire: "#e62829", water: "#2980ef",
  grass: "#3fa129", electric: "#fac000", psychic: "#ef4179", ice: "#3dcef3", dragon: "#5060e1", dark: "#624d4e", fairy: "#ef70ef",
};

export const GENERATIONS = [
  { gen: 1, name: "Kanto", label: "1ª generación" },
  { gen: 2, name: "Johto", label: "2ª generación" },
  { gen: 3, name: "Hoenn", label: "3ª generación" },
  { gen: 4, name: "Sinnoh", label: "4ª generación" },
  { gen: 5, name: "Teselia", label: "5ª generación" },
  { gen: 6, name: "Kalos", label: "6ª generación" },
  { gen: 7, name: "Alola", label: "7ª generación" },
  { gen: 8, name: "Galar", label: "8ª generación" },
  { gen: 9, name: "Paldea", label: "9ª generación" },
];

export const STAT_LABEL: Record<keyof PokemonDetail["stats"], string> = {
  hp: "PS", atk: "Ataque", def: "Defensa", spa: "At. Esp.", spd: "Def. Esp.", spe: "Velocidad",
};

const SPRITES = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";
export const spriteUrl = (id: number) => `${SPRITES}/${id}.png`;
/** Sprites animados (los de Showdown que publica PokeAPI). back = de espaldas, para tu Pokémon. */
export const battleSpriteUrl = (id: number, back = false) => `${SPRITES}/other/showdown/${back ? "back/" : ""}${id}.gif`;
export const backSpriteUrl = (id: number) => `${SPRITES}/back/${id}.png`;
export const artworkUrl = (id: number) => `${SPRITES}/other/official-artwork/${id}.png`;

/** Multiplicador de daño que recibe un Pokémon con estos tipos de un ataque del tipo indicado. */
export function defensiveMultiplier(attack: TypeId, defenders: TypeId[]) {
  return defenders.reduce((m, d) => m * (EFFICACY[attack]?.[d] ?? 1), 1);
}

export function defensiveProfile(defenders: TypeId[]) {
  const groups: Record<string, TypeId[]> = { "4": [], "2": [], "1": [], "0.5": [], "0.25": [], "0": [] };
  for (const t of TYPES) groups[String(defensiveMultiplier(t.id, defenders))]?.push(t.id);
  return groups;
}

export const formatMultiplier = (m: number) => (m === 0.5 ? "½" : m === 0.25 ? "¼" : `${m}`);
export const padDex = (n: number) => `#${String(n).padStart(4, "0")}`;
