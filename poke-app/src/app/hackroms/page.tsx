import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import { HACKROMS } from "@/lib/hackroms";
import HackromsBrowser from "./HackromsBrowser";

export const metadata: Metadata = { title: "Hackroms" };

export default function HackromsPage() {
  return (
    <main className="container">
      <PageHeader group="Jugar" title="Hackroms">Versiones modificadas por fans de los juegos oficiales. Aquí solo hay información y el enlace a la página oficial de cada uno. Todos están en inglés.</PageHeader>
      <HackromsBrowser list={HACKROMS} />
      <p className="small muted" style={{ marginTop: 20 }}>Para jugarlos necesitas tu propia copia del juego original y aplicar el parche que da el autor. Poke KBT no aloja ni enlaza ROMs.</p>
    </main>
  );
}
