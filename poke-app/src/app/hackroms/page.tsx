import type { Metadata } from "next";
import { HACKROMS } from "@/lib/hackroms";
import HackromsBrowser from "./HackromsBrowser";

export const metadata: Metadata = { title: "Hackroms" };

export default function HackromsPage() {
  return (
    <main className="container">
      <div className="label">Juegos de la comunidad</div>
      <h1 style={{ margin: "6px 0 8px" }}>Hackroms</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 20 }}>Versiones modificadas por fans de los juegos oficiales. Aquí solo hay información y el enlace a la página oficial de cada uno. Todos están en inglés.</p>
      <HackromsBrowser list={HACKROMS} />
      <p className="small muted" style={{ marginTop: 20 }}>Para jugarlos necesitas tu propia copia del juego original y aplicar el parche que da el autor. Poke KBT no aloja ni enlaza ROMs.</p>
    </main>
  );
}
