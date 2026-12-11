import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSession } from "@/lib/supabase/server";
import AccessCard from "./AccessCard";

export const metadata: Metadata = { title: "Web privada" };

export default async function AccessPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getSession()) redirect("/");
  const { next } = await searchParams;
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20 }}>
      <AccessCard next={next ?? "/"} configured={isSupabaseConfigured} />
    </main>
  );
}
