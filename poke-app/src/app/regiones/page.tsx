import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Link from "next/link";
import { REGIONS } from "@/lib/regions";
import { regionalCount } from "@/lib/regions-server";
import RegionCardMap from "@/components/RegionCardMap";

export const metadata: Metadata = { title: "Regiones" };

export default function RegionsPage() {
  return (
    <main className="container">
      <PageHeader group="Enciclopedia" title="Regiones">De Kanto a Paldea: mapa, gimnasios, Alto Mando, iniciales, legendarios y la Pokédex de cada región.</PageHeader>
      <div className="cards">
        {REGIONS.map((r) => (
          <Link key={r.slug} href={`/regiones/${r.slug}`} className="card region-card" style={{ "--r1": r.color, "--r2": r.color2 } as React.CSSProperties}>
            <RegionCardMap region={r} />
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
