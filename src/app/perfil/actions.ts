"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getSession } from "@/lib/supabase/server";
import { usernameToEmail } from "@/lib/supabase/env";
import { PHRASE_MAX, TAG_COLORS, TAG_MAX } from "@/lib/profile";
import { TYPES } from "@/lib/pokemon";
import index from "@/data/pokedex-index.json";

export type ActionResult = { ok: boolean; message: string };
const VALID_IDS = new Set((index as { id: number }[]).map((p) => p.id));
const validPokemon = (v: unknown) => (typeof v === "number" && VALID_IDS.has(v) ? v : null);

async function requireUser() {
  const session = await getSession();
  if (!session) throw new Error("Tu sesión ha caducado. Vuelve a entrar.");
  return session;
}

export async function saveProfile(input: {
  display_name: string; phrase: string; favorite_pokemon: number | null; favorite_type: string | null; avatar_pokemon: number | null;
}): Promise<ActionResult> {
  const { userId } = await requireUser();
  const display_name = input.display_name.trim().slice(0, 24);
  if (!display_name) return { ok: false, message: "El nombre visible no puede estar vacío." };
  const phrase = input.phrase.trim().slice(0, PHRASE_MAX) || null;
  const favorite_type = TYPES.some((t) => t.id === input.favorite_type) ? input.favorite_type : null;
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({
    display_name, phrase, favorite_type,
    favorite_pokemon: validPokemon(input.favorite_pokemon),
    avatar_pokemon: validPokemon(input.avatar_pokemon),
  }).eq("id", userId);
  if (error) return { ok: false, message: "No se pudo guardar el perfil." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Perfil guardado." };
}

export async function uploadAvatar(formData: FormData): Promise<ActionResult> {
  const { userId } = await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Elige una imagen." };
  if (file.size > 2 * 1024 * 1024) return { ok: false, message: "La imagen no puede pesar más de 2 MB." };
  if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) return { ok: false, message: "Formato no válido (PNG, JPG, WEBP o GIF)." };
  const supabase = await createClient();
  const ext = file.type.split("/")[1];
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, upsert: true });
  if (error) return { ok: false, message: "No se pudo subir la imagen." };
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  // Borra fotos anteriores
  const { data: old } = await supabase.storage.from("avatars").list(userId);
  const stale = (old ?? []).map((o) => `${userId}/${o.name}`).filter((p) => p !== path);
  if (stale.length) await supabase.storage.from("avatars").remove(stale);
  await supabase.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", userId);
  revalidatePath("/", "layout");
  return { ok: true, message: "Foto actualizada." };
}

export async function removeAvatar(): Promise<ActionResult> {
  const { userId } = await requireUser();
  const supabase = await createClient();
  const { data: old } = await supabase.storage.from("avatars").list(userId);
  if (old?.length) await supabase.storage.from("avatars").remove(old.map((o) => `${userId}/${o.name}`));
  await supabase.from("profiles").update({ avatar_url: null, avatar_pokemon: null }).eq("id", userId);
  revalidatePath("/", "layout");
  return { ok: true, message: "Foto quitada." };
}

export async function saveTag(text: string | null, color: string | null): Promise<ActionResult> {
  const { userId } = await requireUser();
  const tag_text = text ? text.trim().toUpperCase().slice(0, TAG_MAX) || null : null;
  const tag_color = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : TAG_COLORS[0];
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ tag_text, tag_color: tag_text ? tag_color : null }).eq("id", userId);
  if (error) return { ok: false, message: "No se pudo guardar la etiqueta." };
  revalidatePath("/", "layout");
  return { ok: true, message: tag_text ? "Etiqueta guardada." : "Etiqueta quitada." };
}

export async function saveDreamTeam(ids: number[]): Promise<ActionResult> {
  const { userId } = await requireUser();
  const team = ids.map(validPokemon).filter((x): x is number => x !== null).slice(0, 6);
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ dream_team: team }).eq("id", userId);
  if (error) return { ok: false, message: "No se pudo guardar el equipo." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Equipo favorito guardado." };
}

export async function changePassword(current: string, next: string, repeat: string): Promise<ActionResult> {
  const { profile } = await requireUser();
  if (next.length < 6) return { ok: false, message: "La contraseña nueva debe tener al menos 6 caracteres." };
  if (next !== repeat) return { ok: false, message: "Las contraseñas nuevas no coinciden." };
  const supabase = await createClient();
  const { error: authError } = await supabase.auth.signInWithPassword({ email: usernameToEmail(profile.username), password: current });
  if (authError) return { ok: false, message: "La contraseña actual no es correcta." };
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { ok: false, message: "No se pudo cambiar la contraseña." };
  await supabase.auth.signOut({ scope: "others" });
  return { ok: true, message: "Contraseña cambiada. Se ha cerrado la sesión en tus otros dispositivos." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/acceso");
}
