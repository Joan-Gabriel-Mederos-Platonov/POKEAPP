// Poke KBT · src/lib/cron.ts
// Envoltorio común de las tareas automáticas (cron-job.org):
//  · Clave CRON_SECRET (cabecera Authorization: Bearer … o ?key=…).
//  · Candado: si la misma tarea sigue en marcha, la nueva llamada se salta (sin hacer nada dos veces).
//  · Tiempo límite: la tarea recibe una hora tope (~22 s) para trabajar por tandas y parar a tiempo.
//  · Responde SIEMPRE 200 a una llamada con la clave buena (aunque falle) para que cron-job.org no desactive el job.
//  · Apunta la última ejecución en meta (cron:<nombre>) para verla en el panel.
import "server-only";
import { NextResponse } from "next/server";
import { isCron } from "./auth";
import { db } from "./supabase";
import { setMeta } from "./meta";
import { recordError } from "./health";

export const BUDGET_MS = 22_000;
const LOCK_MS = 5 * 60_000; // un candado más viejo que esto se considera abandonado

export const JOBS = { copia: "Copia de seguridad", avisos: "Revisión y avisos" } as const;
export type JobName = keyof typeof JOBS;
export type CronRun = { at: string; ok: boolean; ms: number; skipped?: boolean; summary: string };

async function takeLock(name: string): Promise<boolean> {
  const key = `lock:${name}`;
  await db().from("meta").delete().eq("key", key).lt("updated_at", new Date(Date.now() - LOCK_MS).toISOString());
  const { error } = await db().from("meta").insert({ key, value: "1", updated_at: new Date().toISOString() });
  return !error; // si ya existe la fila (otra ejecución en marcha), insert falla
}
const releaseLock = (name: string) => db().from("meta").delete().eq("key", `lock:${name}`);

export function cronRoute(name: JobName, job: (deadline: number) => Promise<{ summary: string } & Record<string, unknown>>) {
  return async function handler(req: Request) {
    if (!process.env.CRON_SECRET) return NextResponse.json({ ok: false, error: "Falta CRON_SECRET en Vercel." }, { status: 500 });
    if (!isCron(req)) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });

    const start = Date.now();
    let locked = false;
    try {
      locked = await takeLock(name);
      if (!locked) return NextResponse.json({ ok: true, skipped: true, reason: "Ya hay una ejecución en marcha." });
      const result = await job(start + BUDGET_MS);
      const ms = Date.now() - start;
      await setMeta(`cron:${name}`, { at: new Date().toISOString(), ok: true, ms, summary: result.summary } satisfies CronRun);
      return NextResponse.json({ ok: true, ms, ...result });
    } catch (e) {
      console.error(`[cron/${name}]`, e);
      await recordError(`tarea automática: ${JOBS[name]}`, e);
      await setMeta(`cron:${name}`, { at: new Date().toISOString(), ok: false, ms: Date.now() - start, summary: "Falló (mira el último error)" } satisfies CronRun).catch(() => {});
      return NextResponse.json({ ok: false, error: "Error del servidor." });
    } finally {
      if (locked) await releaseLock(name);
    }
  };
}
