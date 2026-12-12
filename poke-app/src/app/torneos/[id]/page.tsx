import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import TorneoView from "./TorneoView";

export const metadata: Metadata = { title: "Torneo" };

export default async function TorneoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="container">
      <PageHeader group="Jugar" title="Torneo" back={{ href: "/torneos", label: "Torneos" }} />
      <TorneoView id={id} />
    </main>
  );
}
