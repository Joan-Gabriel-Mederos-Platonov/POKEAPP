// Poke KBT · src/lib/jugar-api.ts
// Llamadas del navegador a /api/shiny y /api/quiz.
import type { ApiResult } from "./client-api";

async function post<T>(url: string, action: string, data: Record<string, unknown>): Promise<ApiResult & Partial<T>> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return (await res.json()) as ApiResult & Partial<T>;
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo." } as ApiResult & Partial<T>;
  }
}
export const shinyApi = <T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}) => post<T>("/api/shiny", action, data);
export const quizApi = <T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}) => post<T>("/api/quiz", action, data);
