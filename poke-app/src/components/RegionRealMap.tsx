"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { Region } from "@/lib/regions";
import { REGION_MAPS, wikidexFilePage } from "@/lib/region-maps";
import RegionMap from "./RegionMap";

// Mapa oficial de la región con pestañas por versión y el esquema propio como alternativa.
// Si una imagen no carga, se marca como fallida y se muestra el esquema.
export default function RegionRealMap({ region }: { region: Region }) {
  const maps = REGION_MAPS[region.slug] ?? [];
  const [sel, setSel] = useState(maps.length ? 0 : -1); // -1 = esquema
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const [zoom, setZoom] = useState(false);
  const cur = sel >= 0 && !failed.has(sel) ? maps[sel] : null;

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setZoom(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [zoom]);

  const fail = (i: number) => { setFailed((f) => new Set(f).add(i)); setZoom(false); };

  return (
    <div className="rmap">
      <div className="rmap-tabs" role="tablist" aria-label="Versión del mapa">
        {maps.map((mp, i) => (
          <button key={mp.file} type="button" role="tab" aria-selected={sel === i}
            className={`rmap-tab ${sel === i ? "on" : ""}`} onClick={() => setSel(i)}>
            {mp.label}
          </button>
        ))}
        <button type="button" role="tab" aria-selected={sel === -1} className={`rmap-tab ${sel === -1 ? "on" : ""}`} onClick={() => setSel(-1)}>
          Esquema
        </button>
      </div>

      {cur ? (
        <>
          <button type="button" className="rmap-frame" onClick={() => setZoom(true)} title="Ampliar mapa">
            <Image key={cur.src} src={cur.src} alt={`Mapa oficial de ${region.name} (${cur.label})`} width={cur.w} height={cur.h}
              sizes="(max-width: 900px) 100vw, 640px" className="rmap-img" onError={() => fail(sel)} />
            <span className="rmap-zoom small">⤢ Ampliar</span>
          </button>
          <p className="small muted" style={{ margin: "8px 0 0" }}>
            Mapa oficial de {cur.label}{cur.labelled ? ", con los nombres de los lugares" : ""}. Arte © Nintendo / Game Freak; imagen vía{" "}
            <a href={wikidexFilePage(cur.file)} target="_blank" rel="noopener noreferrer">WikiDex</a>.
          </p>
          {zoom && (
            <div className="rmap-lightbox" role="dialog" aria-modal="true" aria-label={`Mapa de ${region.name}`} onClick={() => setZoom(false)}>
              <button type="button" className="rmap-close" onClick={() => setZoom(false)} aria-label="Cerrar">✕</button>
              <div className="rmap-lb-scroll" onClick={(e) => e.stopPropagation()}>
                <Image src={cur.src} alt="" width={cur.w} height={cur.h} sizes="100vw" quality={85} className="rmap-lb-img" onError={() => fail(sel)} />
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {sel >= 0 && failed.has(sel) && (
            <p className="small muted" style={{ margin: "0 0 8px" }}>No se ha podido cargar el mapa oficial; mostramos el esquema.</p>
          )}
          <RegionMap region={region} />
          <div className="rm-legend small muted">
            <span><i className="lg gym" /> {region.gymsTitle.split(" (")[0]}</span>
            <span><i className="lg town" /> Pueblo o ciudad</span>
            <span><i className="lg place" /> Lugar destacado</span>
            <span><i className="lg league" /> Liga</span>
            <span><i className="lg sea" /> Ruta por mar</span>
          </div>
          <p className="small muted" style={{ margin: "8px 0 0" }}>Esquema de cómo se conectan los lugares principales; no es el mapa oficial a escala.</p>
        </>
      )}
    </div>
  );
}
