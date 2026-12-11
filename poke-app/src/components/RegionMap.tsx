import type { Region } from "@/lib/regions";
import { TYPE_COLOR, TYPE_NAME } from "@/lib/pokemon";

// Mapa esquemático: lugares como puntos y rutas como líneas (las de mar, discontinuas).
export default function RegionMap({ region, mini = false }: { region: Region; mini?: boolean }) {
  const at = new Map(region.places.map((pl) => [pl.id, pl]));
  const gymAt = new Map(region.gyms.filter((g) => g.at).map((g) => [g.at!, g]));
  const W = 100, H = 66;
  return (
    <svg className={`region-map ${mini ? "mini" : ""}`} viewBox={`-4 -4 ${W + 8} ${H + 8}`} role="img"
      aria-label={`Mapa esquemático de ${region.name}`} style={{ "--r1": region.color, "--r2": region.color2 } as React.CSSProperties}>
      <defs>
        <pattern id={`grid-${region.slug}${mini ? "-m" : ""}`} width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M5 0H0V5" fill="none" className="rm-grid" strokeWidth=".15" />
        </pattern>
      </defs>
      <rect x="-4" y="-4" width={W + 8} height={H + 8} rx="4" className="rm-sea" />
      <rect x="-4" y="-4" width={W + 8} height={H + 8} rx="4" fill={`url(#grid-${region.slug}${mini ? "-m" : ""})`} />
      {region.links.map(([a, b, kind]) => {
        const A = at.get(a), B = at.get(b);
        if (!A || !B) return null;
        return <line key={`${a}-${b}`} x1={A.x} y1={A.y} x2={B.x} y2={B.y} className={kind === "sea" ? "rm-link sea" : "rm-link"} />;
      })}
      {region.places.map((pl) => {
        const g = gymAt.get(pl.id);
        const types = g ? (Array.isArray(g.type) ? g.type : [g.type]) : [];
        const color = types.length ? TYPE_COLOR[types[0]] : undefined;
        const title = g ? `${pl.name} · ${g.leader} (${types.map((t) => TYPE_NAME[t]).join(" / ")})` : pl.name;
        const r = pl.kind === "league" ? 2.3 : g ? 2 : pl.kind === "place" ? 1.3 : 1.5;
        const pos = pl.label ?? (pl.y < H - 6 ? "b" : "t");
        const lx = pos === "l" ? pl.x - r - 1 : pos === "r" ? pl.x + r + 1 : pl.x;
        const ly = pos === "b" ? pl.y + r + 3 : pos === "t" ? pl.y - r - 1.4 : pl.y + .8;
        const anchor = pos === "l" ? "end" : pos === "r" ? "start" : "middle";
        return (
          <g key={pl.id} className={`rm-node ${pl.kind}`}>
            <title>{title}</title>
            {pl.kind === "league" ? (
              <path d={`M${pl.x} ${pl.y - r * 1.3}L${pl.x + r} ${pl.y}L${pl.x} ${pl.y + r * 1.3}L${pl.x - r} ${pl.y}Z`} className="rm-league" />
            ) : pl.kind === "place" && !g ? (
              <rect x={pl.x - r} y={pl.y - r} width={r * 2} height={r * 2} rx=".5" className="rm-place" />
            ) : (
              <circle cx={pl.x} cy={pl.y} r={r} className={g ? "rm-gym" : "rm-town"} style={color ? { fill: color } : undefined} />
            )}
            {!mini && (
              <text x={lx} y={ly} textAnchor={anchor} className="rm-label">{pl.name}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
