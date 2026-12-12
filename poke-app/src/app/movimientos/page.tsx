import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import MovesBrowser from "./MovesBrowser";

export const metadata: Metadata = { title: "Movimientos" };

export default function MovesPage() {
  return (
    <main className="container">
      <PageHeader group="Enciclopedia" title="Movimientos">Todos los movimientos con su tipo, categoría, potencia, precisión, PP y efecto. Pulsa uno para ver quién lo aprende.</PageHeader>
      <MovesBrowser />
    </main>
  );
}
