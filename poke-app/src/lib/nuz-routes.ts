// Poke KBT · src/lib/nuz-routes.ts
// Rutas y zonas sugeridas según el juego de la sala de Nuzlocke. Son solo sugerencias:
// la ruta de cada captura es texto libre (sirve para hacks como Radical Red).
import { REGIONS } from "./regions";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `Ruta ${from + i}`);

type Rule = { slug: string; test: RegExp; routes: (g: string) => string[] };
const RULES: Rule[] = [
  { slug: "kanto", test: /\b(rojo|azul|amarillo|verde hoja|rojo fuego|anil|let'?s go)\b/, routes: () => range(1, 25) },
  { slug: "johto", test: /\b(oro|plata|cristal|heartgold|soulsilver|oro heartgold|plata soulsilver)\b/, routes: () => range(1, 48) },
  { slug: "hoenn", test: /\b(rubi|zafiro|esmeralda|omega|alfa)\b/, routes: () => range(101, 134) },
  { slug: "sinnoh", test: /\b(diamante|perla|platino|brillante|reluciente)\b/, routes: () => range(201, 230) },
  { slug: "teselia", test: /\b(negro|blanco)\b/, routes: (g) => range(1, /\b2\b/.test(g) ? 24 : 18) },
  { slug: "kalos", test: /\b(kalos|x|y|x e y|x y y)\b/, routes: () => range(1, 22) },
  { slug: "alola", test: /\b(sol|luna|ultrasol|ultraluna|alola)\b/, routes: () => range(1, 17) },
  { slug: "galar", test: /\b(espada|escudo|galar)\b/, routes: () => [...range(1, 10), "Área Silvestre"] },
  { slug: "paldea", test: /\b(escarlata|purpura|paldea)\b/, routes: () => [] },
];

/** Rutas y lugares sugeridos para el juego indicado (vacío si no se reconoce). */
export function routesFor(game: string): string[] {
  const g = norm(game).replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();
  if (!g) return [];
  const rule = RULES.find((r) => r.test.test(g));
  if (!rule) return [];
  const region = REGIONS.find((r) => r.slug === rule.slug);
  const places = (region?.places ?? []).map((p) => p.name);
  return [...new Set([...rule.routes(g), ...places])];
}
