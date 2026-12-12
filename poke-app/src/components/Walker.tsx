"use client";
// Poke KBT · src/components/Walker.tsx
// Toque vivo: de vez en cuando un Pokémon favorito de algún miembro cruza la parte baja de la página.
// No molesta: pointer-events none, poco frecuente, se pausa con la pestaña oculta, no sale en los combates
// y se apaga con el ajuste «Pokémon paseando» del menú Más.
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { battleSpriteUrl, spriteUrl } from "@/lib/pokemon";

export const WALKER_KEY = "walker";
export const WALKER_EVENT = "walker-change";
export const walkerEnabled = () => { try { return localStorage.getItem(WALKER_KEY) !== "off"; } catch { return true; } };

type Trip = { n: number; id: number; dir: 1 | -1; secs: number; lane: number; fallback: boolean };
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export default function Walker({ mine, others }: { mine: number | null; others: number[] }) {
  const pathname = usePathname();
  const [on, setOn] = useState(true);
  const [trip, setTrip] = useState<Trip | null>(null);
  const count = useRef(0);
  const blocked = pathname.startsWith("/combate");

  useEffect(() => {
    setOn(walkerEnabled());
    const f = () => setOn(walkerEnabled());
    window.addEventListener(WALKER_EVENT, f);
    return () => window.removeEventListener(WALKER_EVENT, f);
  }, []);

  useEffect(() => {
    const pool = mine || others.length ? true : false;
    if (!on || blocked || !pool) { setTrip(null); return; }
    let timer: ReturnType<typeof setTimeout>;
    const schedule = (first: boolean) => {
      timer = setTimeout(() => {
        if (document.visibilityState === "visible") {
          // El del usuario sale más a menudo; los de otros miembros, de vez en cuando
          const useMine = mine && (others.length === 0 || Math.random() < 0.65);
          const id = useMine ? mine! : others[Math.floor(Math.random() * others.length)];
          if (id) setTrip({ n: ++count.current, id, dir: Math.random() < 0.5 ? 1 : -1, secs: rand(16, 26), lane: Math.round(rand(0, 18)), fallback: false });
        }
        schedule(false);
      }, (first ? rand(8, 20) : rand(45, 110)) * 1000);
    };
    const onVis = () => { if (document.visibilityState !== "visible") setTrip(null); };
    document.addEventListener("visibilitychange", onVis);
    schedule(true);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", onVis); };
  }, [on, blocked, mine, others]);

  if (!on || blocked || !trip) return null;
  return (
    <div className="walker-lane" aria-hidden="true" style={{ bottom: trip.lane }}>
      <div key={trip.n} className={`walker ${trip.dir === 1 ? "walker-r" : "walker-l"}`} style={{ animationDuration: `${trip.secs}s` }} onAnimationEnd={() => setTrip(null)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={trip.fallback ? spriteUrl(trip.id) : battleSpriteUrl(trip.id)} alt="" className={`walker-img ${trip.dir === 1 ? "flip" : ""}`}
          onError={() => setTrip((t) => (t && !t.fallback ? { ...t, fallback: true } : t))} />
      </div>
    </div>
  );
}
