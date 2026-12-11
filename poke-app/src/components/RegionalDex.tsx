"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { spriteUrl, type TypeId } from "@/lib/pokemon";

type Entry = { id: number; name: string; types: TypeId[] };
const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const STEP = 90;

export default function RegionalDex({ dexes }: { dexes: { name: string; list: Entry[] }[] }) {
  const [tab, setTab] = useState(0);
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(STEP);
  const cur = dexes[tab] ?? dexes[0];
  const rows = useMemo(() => {
    const n = normalize(q.trim());
    return cur.list.map((p, i) => ({ ...p, num: i + 1 })).filter((p) => !n || normalize(p.name).includes(n) || String(p.num) === n);
  }, [cur, q]);
  if (!cur) return null;
  return (
    <div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
        {dexes.length > 1 && (
          <div className="tabbar">
            {dexes.map((d, i) => (
              <button key={d.name} className={i === tab ? "active" : ""} onClick={() => { setTab(i); setLimit(STEP); }}>
                {d.name} <span className="muted mono">{d.list.length}</span>
              </button>
            ))}
          </div>
        )}
        <input className="input" style={{ maxWidth: 280 }} placeholder="Buscar en esta Pokédex…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="small muted" style={{ marginLeft: "auto" }}>{rows.length} Pokémon</span>
      </div>
      <div className="learners">
        {rows.slice(0, limit).map((p) => (
          <Link key={`${p.num}-${p.id}`} href={`/pokedex/${p.id}`} className="learner">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={spriteUrl(p.id)} alt="" width={56} height={56} loading="lazy" />
            <span className="mono small muted">#{String(p.num).padStart(3, "0")}</span>
            <span className="small">{p.name}</span>
          </Link>
        ))}
      </div>
      {rows.length > limit && (
        <div style={{ textAlign: "center", marginTop: 14 }}>
          <button className="btn" onClick={() => setLimit((l) => l + STEP * 2)}>Ver más ({rows.length - limit} restantes)</button>
        </div>
      )}
    </div>
  );
}
