// Poke KBT · src/lib/trades.ts — tipos y límites de los intercambios (servidor y navegador).
export type TradeKind = "busco" | "ofrezco";
export const TRADE_KINDS: { id: TradeKind; label: string }[] = [{ id: "busco", label: "Busco" }, { id: "ofrezco", label: "Ofrezco" }];
export const TRADE_LIMITS = { note: 200, open: 15 };
export type TradeRow = { id: string; kind: TradeKind; pokemon: number; game: string; note: string; shiny: boolean; status: "open" | "closed"; created_at: string; author: string; mine: boolean; canDelete: boolean };
