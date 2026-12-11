import type { Metadata } from "next";
import Link from "next/link";
import { REGIONS } from "@/lib/regions";
import { regionalCount } from "@/lib/regions-server";
import RegionMap from "@/components/RegionMap";

export const metadata: Metadata = { title: "Regiones" };

export default function RegionsPage() {
  return (
    <main className="container">
      <div className="label">Mundo Pokémon</div>
      <h1 style={{ margin: "6px 0 8px" }}>Regiones</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 22 }}>De Kanto a Paldea: mapa, gimnasios, Alto Mando, iniciales, legendarios y la Pokédex de cada región.</p>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
        {REGIONS.map((r) => (
          <Link key={r.slug} href={`/regiones/${r.slug}`} className="card region-card" style={{ "--r1": r.color, "--r2": r.color2 } as React.CSSProperties}>
            <RegionMap region={r} mini />
            <div className="region-card-body">
              <div className="label" style={{ fontSize: ".66rem" }}>{r.gen}ª generación</div>
              <h3>{r.name}</h3>
              <p className="small muted" style={{ margin: "2px 0 8px" }}>{r.games[0]}</p>
              <div className="small muted mono">{regionalCount(r.slug)} Pokémon · {r.gyms.length} {r.gymsTitle.split(" ")[0].toLowerCase()}</div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
