import type { Metadata } from "next";
import MovesBrowser from "./MovesBrowser";

export const metadata: Metadata = { title: "Movimientos" };

export default function MovesPage() {
  return (
    <main className="container">
      <div className="label">Enciclopedia</div>
      <h1 style={{ margin: "6px 0 18px" }}>Movimientos</h1>
      <MovesBrowser />
    </main>
  );
}
