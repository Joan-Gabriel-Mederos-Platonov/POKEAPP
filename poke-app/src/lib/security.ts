// Poke KBT · src/lib/security.ts
// Criptografía de la web: contraseñas (scrypt), códigos de un solo uso (HMAC),
// sesiones firmadas y comparaciones en tiempo constante. Solo se usa en el servidor.
import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = "pk_session";
export const SESSION_DAYS = 30;
export const CODE_DAYS = 7;
export const PW_MIN = 6;
export const PW_MAX = 72;

/** Secreto para firmar sesiones y códigos. Si falta o es corto, error claro. */
export function memberSecret(): string {
  const s = process.env.MEMBER_SECRET ?? "";
  if (s.length < 16) throw new Error("Falta MEMBER_SECRET en Vercel (mínimo 16 caracteres, mejor 32 o más).");
  return s;
}

/** Compara dos textos sin filtrar información por el tiempo que tarda. */
export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) {
    timingSafeEqual(ba, ba);
    return false;
  }
  return timingSafeEqual(ba, bb);
}

export async function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return { hash: key.toString("hex"), salt: salt.toString("hex") };
}

export async function verifyPassword(password: string, hash: string | null, salt: string | null): Promise<boolean> {
  if (!hash || !salt) return false;
  const key = await scrypt(password, Buffer.from(salt, "hex"), 64);
  const stored = Buffer.from(hash, "hex");
  return stored.length === key.length && timingSafeEqual(stored, key);
}

export function validPassword(pw: unknown): pw is string {
  return typeof pw === "string" && pw.length >= PW_MIN && pw.length <= PW_MAX;
}

// Códigos tipo ABCD-EF23, sin letras confusas (I, O, 0, 1)
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newCode(): string {
  const bytes = randomBytes(8);
  const c = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(.{4})(.{4})$/, "$1-$2");

/** Huella del código: lo único que se guarda en la base de datos. */
export function hashCode(code: string): string {
  return createHmac("sha256", memberSecret()).update(`code:${normalizeCode(code)}`).digest("hex");
}

const b64url = (s: string) => Buffer.from(s).toString("base64url");
const sign = (data: string) => createHmac("sha256", memberSecret()).update(`session:${data}`).digest("base64url");

export type SessionPayload = { i: string; h: string; e: number };

/** Crea el valor de la cookie: datos + firma. */
export function createSessionToken(memberId: string, pwHash: string): { token: string; maxAge: number } {
  const maxAge = SESSION_DAYS * 86400;
  const payload: SessionPayload = { i: memberId, h: pwHash.slice(0, 12), e: Math.floor(Date.now() / 1000) + maxAge };
  const data = b64url(JSON.stringify(payload));
  return { token: `${data}.${sign(data)}`, maxAge };
}

/** Comprueba firma y caducidad. La huella de la contraseña se comprueba después contra la base de datos. */
export function readSessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  try {
    if (!safeEqual(sig, sign(data))) return null;
    const p = JSON.parse(Buffer.from(data, "base64url").toString()) as SessionPayload;
    if (typeof p.i !== "string" || typeof p.h !== "string" || typeof p.e !== "number") return null;
    if (p.e < Date.now() / 1000) return null;
    return p;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

// Vista de administrador: cookie firmada de 8 horas que solo sirve para VER la web
// (por ejemplo, en mantenimiento). Las acciones de admin siguen pidiendo la contraseña.
export const ADMIN_VIEW_COOKIE = "pk_admin_view";
export const ADMIN_VIEW_HOURS = 8;
const adminFingerprint = () => createHmac("sha256", memberSecret()).update(`adminpw:${process.env.ADMIN_PASSWORD ?? ""}`).digest("base64url").slice(0, 12);

export function createAdminViewToken(): { token: string; maxAge: number } {
  const maxAge = ADMIN_VIEW_HOURS * 3600;
  const data = b64url(JSON.stringify({ a: adminFingerprint(), e: Math.floor(Date.now() / 1000) + maxAge }));
  return { token: `${data}.${sign(`admin.${data}`)}`, maxAge };
}

export function readAdminViewToken(token: string | undefined | null): boolean {
  if (!token || !token.includes(".") || !process.env.ADMIN_PASSWORD) return false;
  const [data, sig] = token.split(".");
  try {
    if (!safeEqual(sig, sign(`admin.${data}`))) return false;
    const p = JSON.parse(Buffer.from(data, "base64url").toString()) as { a: string; e: number };
    return p.e > Date.now() / 1000 && safeEqual(p.a, adminFingerprint());
  } catch {
    return false;
  }
}
