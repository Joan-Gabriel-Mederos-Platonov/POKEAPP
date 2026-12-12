// Poke KBT · src/lib/backup.ts
// Copias de seguridad: todas las tablas en un JSON comprimido (gzip) dentro del cajón privado "copias".
// Se guardan las 4 últimas. Se recorren de la tabla más pequeña a la más grande.
import "server-only";
import { gzipSync, gunzipSync } from "node:zlib";
import { db, fetchAll, isMissingTable } from "./supabase";
import { setMeta } from "./meta";

export const BACKUP_BUCKET = "copias";
export const KEEP = 4;
const MAX_BYTES = 50 * 1024 * 1024; // límite del cajón (de sobra: hoy ocupan pocos KB)

// [tabla, columna para ordenar, columna clave para restaurar]
const TABLES: [string, string, string][] = [
  ["site_flags", "key", "key"],
  ["meta", "key", "key"],
  ["members", "created_at", "id"],
  ["nuz_rooms", "created_at", "id"],
  ["nuz_players", "joined_at", "room_id,member_id"],
  ["nuz_mons", "created_at", "id"],
  ["nuz_events", "id", "id"],
  ["teams", "created_at", "id"],
  ["trivia_answers", "created_at", "member_id,week"],
  ["guess_progress", "updated_at", "member_id"],
  ["dex_progress", "updated_at", "member_id"],
  ["team_shares", "created_at", "id"],
  ["team_votes", "created_at", "share_id,member_id"],
  ["events", "created_at", "id"],
  ["event_rsvps", "created_at", "event_id,member_id"],
  ["battle_results", "finished_at", "battle_id"],
  ["tournaments", "created_at", "id"],
  ["tournament_players", "joined_at", "tournament_id,member_id"],
  ["tournament_matches", "tournament_id", "id"],
  ["shiny_hunts", "created_at", "id"],
  ["quiz_runs", "created_at", "member_id,seed"],
  ["trades", "created_at", "id"],
];
// Tablas que pueden no existir todavía si aún no se ha ejecutado su SQL: se saltan sin error.
const OPTIONAL = new Set(["nuz_rooms", "nuz_players", "nuz_mons", "nuz_events", "teams", "trivia_answers", "guess_progress", "dex_progress", "team_shares", "team_votes", "events", "event_rsvps", "battle_results", "tournaments", "tournament_players", "tournament_matches", "shiny_hunts", "quiz_runs", "trades"]);

export type BackupFile = { name: string; created_at: string; bytes: number };
export type BackupData = { app: "poke-kbt"; version: 1; created_at: string; tables: Record<string, Record<string, unknown>[]> };

declare global {
  // eslint-disable-next-line no-var
  var __POKE_BACKUP_BUCKET_OK: boolean | undefined;
}

async function ensureBucket() {
  if (globalThis.__POKE_BACKUP_BUCKET_OK) return;
  const { data } = await db().storage.getBucket(BACKUP_BUCKET);
  if (!data) {
    const { error } = await db().storage.createBucket(BACKUP_BUCKET, { public: false, fileSizeLimit: MAX_BYTES });
    if (error && !/already exists/i.test(error.message)) throw error;
  }
  globalThis.__POKE_BACKUP_BUCKET_OK = true;
}

/** Lee todas las tablas. Los contadores de fallos del admin (admfail:*) no se copian. */
export async function collect(): Promise<BackupData> {
  const tables: BackupData["tables"] = {};
  for (const [name, order] of TABLES) {
    let rows: Record<string, unknown>[];
    try {
      rows = await fetchAll<Record<string, unknown>>(name, "*", order);
    } catch (e) {
      if (OPTIONAL.has(name) && isMissingTable(e as { code?: string })) continue;
      throw e;
    }
    if (name === "site_flags") rows = rows.filter((r) => !String(r.key).startsWith("admfail:"));
    tables[name] = rows;
  }
  return { app: "poke-kbt", version: 1, created_at: new Date().toISOString(), tables };
}

const stamp = (d: Date) => d.toISOString().slice(0, 16).replace(":", "-"); // 2026-12-11T22-40

/** Hace una copia, la sube, borra las antiguas y apunta el resultado en meta. */
export async function makeBackup(): Promise<BackupFile & { rows: number }> {
  await ensureBucket();
  const data = await collect();
  const gz = gzipSync(Buffer.from(JSON.stringify(data)), { level: 9 });
  const name = `copia-${stamp(new Date(data.created_at))}.json.gz`;
  const { error } = await db().storage.from(BACKUP_BUCKET).upload(name, gz, { contentType: "application/gzip", upsert: true });
  if (error) throw error;

  const all = await listBackups();
  const old = all.slice(KEEP).map((f) => f.name);
  if (old.length) await db().storage.from(BACKUP_BUCKET).remove(old);

  const rows = Object.values(data.tables).reduce((n, t) => n + t.length, 0);
  const info = { name, created_at: data.created_at, bytes: gz.length, rows };
  await setMeta("last_backup", info);
  return info;
}

/** Copias guardadas, de la más nueva a la más antigua. */
export async function listBackups(): Promise<BackupFile[]> {
  await ensureBucket();
  const { data, error } = await db().storage.from(BACKUP_BUCKET).list("", { limit: 100, sortBy: { column: "name", order: "desc" } });
  if (error) throw error;
  return (data ?? [])
    .filter((f) => /^copia-.*\.json\.gz$/.test(f.name))
    .map((f) => ({ name: f.name, created_at: (f.created_at as string) ?? "", bytes: Number(f.metadata?.size ?? 0) }))
    .sort((a, b) => b.name.localeCompare(a.name));
}

const SAFE_NAME = /^copia-[0-9T-]+\.json\.gz$/;

export async function readBackup(name: string): Promise<BackupData> {
  if (!SAFE_NAME.test(name)) throw new Error("Nombre de copia no válido.");
  const { data, error } = await db().storage.from(BACKUP_BUCKET).download(name);
  if (error || !data) throw error ?? new Error("Copia no encontrada.");
  return JSON.parse(gunzipSync(Buffer.from(await data.arrayBuffer())).toString("utf8"));
}

/** Restaura una copia: vuelve a escribir sus filas (no borra las que se crearon después). */
export async function restoreBackup(data: BackupData): Promise<number> {
  if (data?.app !== "poke-kbt" || data.version !== 1 || typeof data.tables !== "object") throw new Error("El archivo no es una copia de Poke KBT.");
  let n = 0;
  for (const [name, , key] of TABLES) {
    const rows = data.tables[name];
    if (!Array.isArray(rows)) continue;
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await db().from(name).upsert(rows.slice(i, i + 500), { onConflict: key });
      if (error) throw error;
    }
    n += rows.length;
  }
  return n;
}

export const isSafeBackupName = (name: unknown): name is string => typeof name === "string" && SAFE_NAME.test(name);
