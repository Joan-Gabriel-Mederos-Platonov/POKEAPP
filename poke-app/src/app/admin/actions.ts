"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createAdminClient, getSession } from "@/lib/supabase/server";

export type AdminResult = { ok: boolean; message: string; code?: string };

async function requireAdmin() {
  const session = await getSession();
  if (!session?.profile.is_admin) throw new Error("Solo el administrador puede hacer esto.");
  return session;
}

// Sin caracteres confusos (0/O, 1/I)
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newCode() {
  const bytes = randomBytes(10);
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `KBT-${chars.slice(0, 5)}-${chars.slice(5)}`;
}

export async function generateCode(note: string, days: number): Promise<AdminResult> {
  const { userId } = await requireAdmin();
  const admin = createAdminClient();
  const code = newCode();
  const expires_at = days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null;
  const { error } = await admin.from("invite_codes").insert({ code, note: note.trim().slice(0, 60) || null, created_by: userId, expires_at });
  if (error) return { ok: false, message: "No se pudo generar el código." };
  revalidatePath("/admin");
  return { ok: true, message: "Código generado. Pásaselo a la persona que quieras dar de alta.", code };
}

export async function revokeCode(code: string): Promise<AdminResult> {
  await requireAdmin();
  const { error } = await createAdminClient().from("invite_codes").update({ revoked: true }).eq("code", code).is("used_by", null);
  if (error) return { ok: false, message: "No se pudo anular el código." };
  revalidatePath("/admin");
  return { ok: true, message: "Código anulado." };
}

export async function setAdmin(userId: string, value: boolean): Promise<AdminResult> {
  const session = await requireAdmin();
  if (userId === session.userId && !value) return { ok: false, message: "No puedes quitarte el rol de administrador a ti mismo." };
  const { error } = await createAdminClient().from("profiles").update({ is_admin: value }).eq("id", userId);
  if (error) return { ok: false, message: "No se pudo cambiar el rol." };
  revalidatePath("/admin");
  return { ok: true, message: value ? "Ahora es administrador." : "Ya no es administrador." };
}

export async function resetPassword(userId: string): Promise<AdminResult> {
  await requireAdmin();
  const temp = randomBytes(6).toString("base64url");
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, { password: temp });
  if (error) return { ok: false, message: "No se pudo restablecer la contraseña." };
  return { ok: true, message: `Contraseña temporal: ${temp} (pídele que la cambie en Cuenta).` };
}

export async function removeMember(userId: string): Promise<AdminResult> {
  const session = await requireAdmin();
  if (userId === session.userId) return { ok: false, message: "No puedes eliminar tu propia cuenta." };
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) return { ok: false, message: "No se pudo eliminar al miembro." };
  revalidatePath("/admin");
  return { ok: true, message: "Miembro eliminado." };
}
