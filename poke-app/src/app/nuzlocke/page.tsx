import type { Metadata } from "next";
import Lobby from "./Lobby";

export const metadata: Metadata = { title: "Salas de Nuzlocke" };

export default function NuzlockePage() {
  return (
    <main className="container">
      <div className="label">Jugar juntos</div>
      <h1 style={{ margin: "6px 0 8px" }}>Salas de Nuzlocke</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 22 }}>Crea una sala para vuestro reto, comparte el código y llevad cada uno vuestro equipo, caja, cementerio, vidas y medallas. Todo se ve en directo.</p>
      <Lobby />
    </main>
  );
}
