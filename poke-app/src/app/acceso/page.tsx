// Poke KBT · src/app/acceso/page.tsx
// Pantalla "Web privada": entrar como miembro, activar la cuenta con un código o entrar como administrador.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMember } from "@/lib/auth";
import AccessCard from "./AccessCard";

export const metadata: Metadata = { title: "Web privada" };

function configProblem(): string | null {
  const missing = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "MEMBER_SECRET", "ADMIN_PASSWORD"].filter((k) => !process.env[k]);
  if (missing.length) return `Faltan variables en Vercel: ${missing.join(", ")}.`;
  if ((process.env.MEMBER_SECRET ?? "").length < 16) return "MEMBER_SECRET es demasiado corto (mínimo 16 caracteres, mejor 32 o más).";
  return null;
}

export default async function AccessPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getMember()) redirect("/");
  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  return (
    <main style={{ minHeight: "calc(100dvh - 120px)", display: "grid", placeItems: "center", padding: 20 }}>
      <AccessCard next={safeNext} problem={configProblem()} />
    </main>
  );
}
