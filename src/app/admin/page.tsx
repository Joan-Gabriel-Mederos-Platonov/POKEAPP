import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createAdminClient, getSession } from "@/lib/supabase/server";
import type { Profile } from "@/lib/profile";
import AdminPanel, { type InviteRow } from "./AdminPanel";

export const metadata: Metadata = { title: "Panel de administración" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();
  if (!session?.profile.is_admin) redirect("/");
  const admin = createAdminClient();
  const [{ data: members }, { data: codes }] = await Promise.all([
    admin.from("profiles").select("*").order("created_at"),
    admin.from("invite_codes").select("*").order("created_at", { ascending: false }).limit(200),
  ]);
  return (
    <main className="container">
      <AdminPanel me={session.userId} members={(members ?? []) as Profile[]} codes={(codes ?? []) as InviteRow[]} />
    </main>
  );
}
