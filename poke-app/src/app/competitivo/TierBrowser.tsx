"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { spriteUrl } from "@/lib/pokemon";
import TypeBadge from "@/components/TypeBadge";
import type { TierEntry } from "@/lib/competitive-server";

export default function TierBrowser({ list, tiers }: { list: TierEntry[]; tiers: { id: string; name: string; text: string }[] }) {
  const [tier, setTier] = useState("OU");
  const [q, setQ] = useState("");
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of list) m.set(p.tier, (m.get(p.tier) ?? 0) + 1);
    return m;
  }, [list]);
  const search = q.trim().toLowerCase();
  const shown = search ? list.filter((p) => p.name.toLowerCase().includes(search)) : list.filter((p) => p.tier === tier);
  const info = tiers.find((t) => t.id === tier);

  return (
    <div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {tiers.filter((t) => counts.get(t.id)).map((t) => (
          <button key={t.id} type="button" className={`chip ${!search && t.id === tier ? "active" : ""}`} onClick={() => { setTier(t.id); setQ(""); }}>
            {t.id} <span style={{ opacity: 0.65, fontWeight: 500 }}>{counts.get(t.id)}</span>
          </button>
        ))}
      </div>
      <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un Pokémon en todos los tiers…" style={{ maxWidth: 360, marginBottom: 12 }} />
      {!search && info && <p className="small" style={{ margin: "0 0 14px" }}><b>{info.name}.</b> <span className="muted">{info.text}</span></p>}
      {shown.length === 0 ? <p className="muted small">No hay ningún Pokémon con ese nombre en los tiers.</p> : (
        <div className="tier-grid">
          {shown.map((p) => (
            <Link key={p.id} href={`/pokedex/${p.id}`} className="card tier-mon">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={spriteUrl(p.id)} alt="" width={56} height={56} loading="lazy" />
              <div style={{ minWidth: 0 }}>
                <div className="tier-name">{p.name}</div>
                <div style={{ display: "flex", gap: 3, marginTop: 3, alignItems: "center" }}>
                  {p.types.map((t) => <TypeBadge key={t} type={t} small />)}
                  {search && <span className="pill" style={{ marginLeft: 4 }}>{p.tier}</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
