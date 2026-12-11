// Poke KBT · src/lib/health.ts
// Salud de la web: último error, filas por tabla, tamaño de la base y de Storage, copias y variables.
import "server-only";
import { db } from "./supabase";
import { getMeta, setMeta } from "./meta";

export const DB_LIMIT = 500 * 1024 * 1024;       // Supabase Free: 500 MB de base de datos
export const STORAGE_LIMIT = 1024 * 1024 * 1024; // Supabase Free: 1 GB de Storage
export const WARN_AT = 0.8;                      // avisar al 80 %
export const BACKUP_MAX_DAYS = 8;                // la copia es semanal: avisar si pasa de 8 días

export type LastError = { at: string; where: string; message: string; count: number };
type CronRun = { at: string; ok: boolean; ms: number; summary: string };
type LastBackup = { name: string; created_at: string; rows: number; bytes: number };

/** Guarda el último error del servidor (sin datos privados: solo el sitio y un mensaje corto). */
export async function recordError(where: string, e: unknown) {
  try {
    const raw = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
    const message = raw.replace(/(key|token|secret|password|bearer)\S*/gi, "$1…").slice(0, 200);
    const prev = await getMeta<LastError>("last_error");
    const count = prev && prev.message === message ? prev.count + 1 : 1;
    await setMeta("last_error", { at: new Date().toISOString(), where, message, count } satisfies LastError);
  } catch {
    // Si ni siquiera se puede guardar el error, no hacemos nada más (ya está en los registros de Vercel).
  }
}

async function rpcNumber(fn: string): Promise<number | null> {
  const { data, error } = await db().rpc(fn);
  if (error) return null; // falta el SQL 0005_salud.sql
  return Number(data);
}

async function count(table: string): Promise<number | null> {
  const { count: n, error } = await db().from(table).select("*", { count: "exact", head: true });
  return error ? null : n ?? 0;
}

export const ENV_NAMES = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "ADMIN_PASSWORD", "MEMBER_SECRET", "CRON_SECRET", "DISCORD_WEBHOOK_URL", "APP_TZ"] as const;

export async function getHealth() {
  const [members, flags, meta, dbSize, storageSize, lastError, lastBackup, cronCopia, cronAvisos] = await Promise.all([
    count("members"), count("site_flags"), count("meta"),
    rpcNumber("pk_db_size"), rpcNumber("pk_storage_size"),
    getMeta<LastError>("last_error"), getMeta<LastBackup>("last_backup"),
    getMeta<CronRun>("cron:copia"), getMeta<CronRun>("cron:avisos"),
  ]);
  const backupAgeDays = lastBackup ? (Date.now() - new Date(lastBackup.created_at).getTime()) / 86_400_000 : null;
  return {
    rows: { members, site_flags: flags, meta },
    db: { bytes: dbSize, limit: DB_LIMIT },
    storage: { bytes: storageSize, limit: STORAGE_LIMIT },
    sqlMissing: dbSize === null,
    lastError,
    lastBackup,
    backupAgeDays,
    crons: { copia: cronCopia, avisos: cronAvisos },
    env: Object.fromEntries(ENV_NAMES.map((n) => [n, Boolean(process.env[n])])) as Record<(typeof ENV_NAMES)[number], boolean>,
    checkedAt: new Date().toISOString(),
  };
}
export type Health = Awaited<ReturnType<typeof getHealth>>;
