// Poke KBT · src/lib/avatar.ts
// Fotos de perfil: validación estricta y cajón privado de Storage para la versión grande.
import "server-only";
import { db } from "./supabase";

export const BUCKET = "fotos";
export const SMALL_MAX = 9 * 1024;   // bytes de imagen (no de texto base64)
export const LARGE_MAX = 90 * 1024;
const DATA_URL = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/]+={0,2})$/;

/** Valida un data URL de imagen y devuelve sus bytes, o null si no es válido o pesa demasiado. */
export function parseImage(value: unknown, max: number): { type: string; bytes: Buffer } | null {
  if (typeof value !== "string" || value.length > max * 1.4 + 64) return null;
  const m = DATA_URL.exec(value);
  if (!m) return null;
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length === 0 || bytes.length > max) return null;
  return { type: m[1], bytes };
}

declare global {
  // eslint-disable-next-line no-var
  var __POKE_BUCKET_OK: boolean | undefined;
}

/** Crea el cajón privado si no existe (solo la primera vez). */
async function ensureBucket() {
  if (globalThis.__POKE_BUCKET_OK) return;
  const { data } = await db().storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await db().storage.createBucket(BUCKET, { public: false, fileSizeLimit: LARGE_MAX, allowedMimeTypes: ["image/webp", "image/jpeg", "image/png"] });
    if (error && !/already exists/i.test(error.message)) throw error;
  }
  globalThis.__POKE_BUCKET_OK = true;
}

export async function saveLarge(memberId: string, img: { type: string; bytes: Buffer }) {
  await ensureBucket();
  const { error } = await db().storage.from(BUCKET).upload(memberId, img.bytes, { contentType: img.type, upsert: true, cacheControl: "31536000" });
  if (error) throw error;
}

export async function removeLarge(memberId: string) {
  try {
    await db().storage.from(BUCKET).remove([memberId]);
  } catch {
    // si no existe, no pasa nada
  }
}

export async function loadLarge(memberId: string): Promise<{ type: string; bytes: Buffer } | null> {
  const { data, error } = await db().storage.from(BUCKET).download(memberId);
  if (error || !data) return null;
  return { type: data.type || "image/webp", bytes: Buffer.from(await data.arrayBuffer()) };
}
