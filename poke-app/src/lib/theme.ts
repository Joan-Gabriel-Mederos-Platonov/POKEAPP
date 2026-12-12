// Poke KBT · src/lib/theme.ts
// Temas de color por tipo. Cambian solo las variables de acento (--red-1, --red-2, --teal, --border-strong, --glow);
// el fondo y los textos siguen siendo los del modo oscuro/claro, así el contraste se mantiene.
import { TYPE_COLOR, TYPE_NAME, TYPES, type TypeId } from "./pokemon";

/** Valores válidos de members.theme: "" (Rojo Poké Ball), "auto" (según el favorito) o un tipo. */
export const THEME_AUTO = "auto";
export const isThemeValue = (v: unknown): v is string => v === "" || v === THEME_AUTO || TYPES.some((t) => t.id === v);

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (c: string, to: number, amt: number) => "#" + hex(c).map((v) => Math.round(v + (to - v) * amt).toString(16).padStart(2, "0")).join("");
const lum = (c: string) => { const [r, g, b] = hex(c).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Oscurece el color hasta que el texto blanco encima tenga contraste suficiente (≥ 4,5:1 aprox.). */
const forWhiteText = (c: string) => { let x = c; for (let i = 0; i < 12 && lum(x) > 0.18; i++) x = mix(x, 0, 0.12); return x; };

export function themeCss(type: TypeId): string {
  const base = TYPE_COLOR[type];
  const dark = forWhiteText(mix(base, 255, 0.05));
  const r1 = dark, r2 = mix(dark, 0, 0.32);
  const accent = mix(base, 255, 0.45);
  const rgb = (c: string) => hex(c).join(",");
  const l1 = forWhiteText(mix(base, 0, 0.1)), l2 = mix(l1, 0, 0.28), lAccent = forWhiteText(mix(base, 0, 0.35));
  return `:root[data-type]{--red-1:${r1};--red-2:${r2};--teal:${accent};--border-strong:rgba(${rgb(r1)},.55);--glow:radial-gradient(1000px 520px at 85% -8%,rgba(${rgb(r2)},.2),transparent 62%),radial-gradient(800px 480px at -5% 105%,rgba(${rgb(accent)},.07),transparent 60%)}`
    + `:root[data-type][data-theme="light"]{--red-1:${l1};--red-2:${l2};--teal:${lAccent};--border-strong:rgba(${rgb(l1)},.5);--glow:radial-gradient(1000px 520px at 85% -8%,rgba(${rgb(l1)},.12),transparent 62%)}`;
}

export const THEME_OPTIONS = [
  { value: "", label: "Rojo Poké Ball (por defecto)" },
  { value: THEME_AUTO, label: "Según mi Pokémon o tipo favorito" },
  ...TYPES.map((t) => ({ value: t.id as string, label: `Tipo ${TYPE_NAME[t.id].toLowerCase()}` })),
];
