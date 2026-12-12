"use client";

import { useState } from "react";
import Image from "next/image";
import type { Region } from "@/lib/regions";
import { REGION_MAPS } from "@/lib/region-maps";
import RegionMap from "./RegionMap";

// Miniatura de la tarjeta de región: mapa oficial, o el esquema si no hay o no carga.
export default function RegionCardMap({ region }: { region: Region }) {
  const mp = REGION_MAPS[region.slug]?.[0];
  const [failed, setFailed] = useState(false);
  if (!mp || failed) return <RegionMap region={region} mini />;
  return (
    <div className="rmap-card">
      <Image src={mp.src} alt="" fill sizes="(max-width: 700px) 100vw, 360px" className="rmap-card-img" onError={() => setFailed(true)} />
    </div>
  );
}
