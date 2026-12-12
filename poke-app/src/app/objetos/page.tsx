import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import ItemsBrowser from "./ItemsBrowser";

export const metadata: Metadata = { title: "Objetos" };

export default function ItemsPage() {
  return (
    <main className="container">
      <PageHeader group="Enciclopedia" title="Objetos">Objetos equipables, bayas, Poké Balls, megapiedras y medicinas, con lo que hace cada uno.</PageHeader>
      <ItemsBrowser />
    </main>
  );
}
