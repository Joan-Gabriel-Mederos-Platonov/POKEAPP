"use server";
import { redirect } from "next/navigation";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, usernameToEmail } from "@/lib/supabase/env";

export type FormState = { error?: string } | undefined;
const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const safeNext = (n: FormDataEntryValue | null) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/");

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: "La web aún no está conectada a Supabase." };
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) return { error: "Escribe tu usuario y tu contraseña." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password });
  if (error) return { error: "Usuario o contraseña incorrectos." };
  redirect(safeNext(formData.get("next")));
}

/** Traduce los errores de Supabase a algo que se pueda arreglar. */
function explainDbError(error: { code?: string; message?: string } | null) {
  if (!error) return "";
  if (error.code === "PGRST205" || error.code === "42P01" || /does not exist|schema cache/i.test(error.message ?? "")) {
    return " Falta ejecutar el archivo SQL (poke-app/supabase/migrations/0001_base.sql) en Supabase > SQL Editor.";
  }
  if (error.code === "42501" || /permission denied/i.test(error.message ?? "")) {
    return " Faltan permisos en la base de datos: ejecuta poke-app/supabase/migrations/0002_permisos.sql en Supabase > SQL Editor.";
  }
  if (/invalid api key|jwt|unauthorized/i.test(error.message ?? "")) {
    return " Revisa SUPABASE_SERVICE_ROLE_KEY en Vercel (debe ser la clave secreta sb_secret_… o service_role).";
  }
  return ` Detalle: ${error.message ?? error.code}`;
}

async function createMember(username: string, displayName: string, password: string, isAdmin: boolean) {
  const admin = createAdminClient();
  const { data: taken, error: tErr } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (tErr) return { error: "No se pudo comprobar el usuario." + explainDbError(tErr) } as const;
  if (taken) return { error: "Ese nombre de usuario ya existe." } as const;
  const { data, error } = await admin.auth.admin.createUser({
    email: usernameToEmail(username), password, email_confirm: true, user_metadata: { username },
  });
  if (error || !data.user) {
    const msg = /already been registered|already exists/i.test(error?.message ?? "") ? " Ese usuario ya existe en Supabase > Authentication > Users: bórralo allí y vuelve a intentarlo." : explainDbError(error);
    return { error: "No se pudo crear la cuenta." + msg } as const;
  }
  const { error: pErr } = await admin.from("profiles").insert({ id: data.user.id, username, display_name: displayName, is_admin: isAdmin });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: "No se pudo crear el perfil." + explainDbError(pErr) } as const;
  }
  return { userId: data.user.id } as const;
}

function readSignup(formData: FormData) {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const displayName = String(formData.get("display_name") ?? "").trim().slice(0, 24) || username;
  const password = String(formData.get("password") ?? "");
  const repeat = String(formData.get("repeat") ?? "");
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  let error: string | undefined;
  if (!USERNAME_RE.test(username)) error = "El usuario debe tener de 3 a 20 caracteres: letras minúsculas, números o _.";
  else if (password.length < 6) error = "La contraseña debe tener al menos 6 caracteres.";
  else if (password !== repeat) error = "Las contraseñas no coinciden.";
  return { username, displayName, password, code, error };
}

/** Alta de un miembro nuevo con un código generado por el administrador. */
export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: "La web aún no está conectada a Supabase." };
  const f = readSignup(formData);
  if (f.error) return { error: f.error };
  const admin = createAdminClient();
  const { data: invite } = await admin.from("invite_codes").select("*").eq("code", f.code).maybeSingle();
  if (!invite || invite.revoked || invite.used_by || (invite.expires_at && new Date(invite.expires_at) < new Date())) {
    return { error: "El código de alta no es válido o ya se ha usado." };
  }
  // Reservamos el código antes de crear la cuenta para que no se use dos veces
  const { data: claimed } = await admin.from("invite_codes").update({ used_at: new Date().toISOString() })
    .eq("code", f.code).is("used_at", null).select("code");
  if (!claimed?.length) return { error: "El código de alta no es válido o ya se ha usado." };
  const created = await createMember(f.username, f.displayName, f.password, false);
  if ("error" in created) {
    await admin.from("invite_codes").update({ used_at: null }).eq("code", f.code);
    return { error: created.error };
  }
  await admin.from("invite_codes").update({ used_by: created.userId }).eq("code", f.code);
  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: usernameToEmail(f.username), password: f.password });
  redirect("/");
}

/** Crea la primera cuenta de administrador. Solo funciona mientras no exista ninguno. */
export async function setupAdmin(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return { error: "La web aún no está conectada a Supabase." };
  const setupCode = process.env.ADMIN_SETUP_CODE;
  const f = readSignup(formData);
  if (!setupCode || f.code !== setupCode.toUpperCase()) return { error: "El código de administrador no es correcto." };
  if (f.error) return { error: f.error };
  const admin = createAdminClient();
  const { count, error: cErr } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("is_admin", true);
  if (cErr) return { error: "No se pudo leer la base de datos." + explainDbError(cErr) };
  if ((count ?? 0) > 0) return { error: "Ya existe un administrador. Entra con tu cuenta." };
  const created = await createMember(f.username, f.displayName, f.password, true);
  if ("error" in created) return { error: created.error };
  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: usernameToEmail(f.username), password: f.password });
  redirect("/admin");
}
