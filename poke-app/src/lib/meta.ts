// Poke KBT · src/lib/meta.ts
// Tabla meta (estado interno): la columna value es texto, así que guardamos JSON como texto.
import "server-only";
import { db } from "./supabase";

export async function getMeta<T>(key: string): Promise<T | null> {
  const { data, error } = await db().from("meta").select("value").eq("key", key).maybeSingle();
  if (error) throw error;
  if (!data?.value) return null;
  try {
    return JSON.parse(data.value as string) as T;
  } catch {
    return null;
  }
}

export async function setMeta(key: string, value: unknown) {
  const { error } = await db().from("meta").upsert({ key, value: JSON.stringify(value), updated_at: new Date().toISOString() });
  if (error) throw error;
}
