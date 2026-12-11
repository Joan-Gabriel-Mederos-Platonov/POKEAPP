import type { Metadata } from "next";
import ItemsBrowser from "./ItemsBrowser";

export const metadata: Metadata = { title: "Objetos" };

export default function ItemsPage() {
  return (
    <main className="container">
      <div className="label">Enciclopedia</div>
      <h1 style={{ margin: "6px 0 18px" }}>Objetos</h1>
      <ItemsBrowser />
    </main>
  );
}
