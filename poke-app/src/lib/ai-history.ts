// Poke KBT · src/lib/ai-history.ts
// Historial de combates contra la IA: se guarda solo en el navegador (sin base de datos).
export type AiRecord = { at: number; result: "win" | "lose" | "tie"; turns: number; format: string; difficulty: string; team: string; size: number };
const KEY = "pk_ai_history";

export function readHistory(): AiRecord[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]") as AiRecord[]; } catch { return []; }
}
export function addHistory(r: AiRecord) {
  try { localStorage.setItem(KEY, JSON.stringify([r, ...readHistory()].slice(0, 30))); } catch { /* sin espacio */ }
}
export function clearHistory() { try { localStorage.removeItem(KEY); } catch { /* nada */ } }
