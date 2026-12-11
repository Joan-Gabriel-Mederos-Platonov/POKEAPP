import Link from "next/link";
export default function NotFound() {
  return (
    <main className="container" style={{ textAlign: "center", paddingTop: 80 }}>
      <div className="label">Error 404</div>
      <h1 style={{ margin: "8px 0" }}>Aquí no hay ningún Pokémon salvaje</h1>
      <p className="muted">La página que buscas no existe.</p>
      <Link href="/" className="btn btn-gold" style={{ marginTop: 14 }}>Volver al inicio</Link>
    </main>
  );
}
