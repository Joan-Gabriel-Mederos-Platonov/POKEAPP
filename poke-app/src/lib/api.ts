// Poke KBT · src/lib/api.ts
// Ayudas comunes para las rutas /api: respuestas JSON y errores en español.
import "server-only";
import { NextResponse } from "next/server";
import { MISSING_SQL, isMissingTable } from "./supabase";
import { recordError } from "./health";

export const ok = (data: Record<string, unknown> = {}, init?: ResponseInit) => NextResponse.json({ ok: true, ...data }, init);
export const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

/** Error inesperado: el detalle va solo a los registros del servidor, nunca al navegador. */
export async function serverError(e: unknown, where = "api") {
  const err = e as { code?: string; message?: string };
  if (isMissingTable(err)) return fail(MISSING_SQL, 500);
  if (/MEMBER_SECRET|SUPABASE_URL|SERVICE_ROLE/.test(err?.message ?? "")) return fail(err.message!, 500);
  console.error(e);
  await recordError(where, e);
  return fail("Error del servidor.", 500);
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}
