"use client";
// Poke KBT · src/components/Walker.tsx
// Toque vivo: de vez en cuando un Pokémon favorito de algún miembro recorre la página (en diagonal, bajando por un
// lateral con una parada, cruzando por abajo…) y desaparece. Al clicarlo no pasa nada; al poner el ratón encima
// muestra el nombre del miembro. Poco frecuente, se pausa con la pestaña oculta, no sale en los combates y se apaga
// con el ajuste «Pokémon paseando» del menú Más.
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { battleSpriteUrl, spriteUrl } from "@/lib/pokemon";

export const WALKER_KEY = "walker";
export const WALKER_EVENT = "walker-change";
export const walkerEnabled = () => { try { return localStorage.getItem(WALKER_KEY) !== "off"; } catch { return true; } };

type Owner = { id: number; name: string };
type Pt = { x: number; y: number; pause?: number };
type Trip = { n: number; id: number; owner: string; fallback: boolean; flip: boolean; pts: Pt[] };
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const SIZE = 90;

/** Trayectoria aleatoria en píxeles (fuera de pantalla al empezar y al acabar). */
function makePath(w: number, h: number): Pt[] {
  const kind = pick(["diagonal", "diagonal", "lateral", "bottom", "top"] as const);
  const ltr = Math.random() < 0.5;
  const off = SIZE + 20;
  if (kind === "diagonal") {
    const down = Math.random() < 0.5;
    const y0 = down ? rand(-off, h * 0.25) : rand(h * 0.75, h + off), y1 = down ? rand(h * 0.75, h + off) : rand(-off, h * 0.25);
    return [{ x: ltr ? -off : w + off, y: y0 }, { x: ltr ? w + off : -off, y: y1 }];
  }
  if (kind === "lateral") { // baja por un lateral, se para y sigue
    const x = ltr ? rand(8, Math.min(90, w * 0.08)) : w - SIZE - rand(8, Math.min(90, w * 0.08));
    const stop = rand(h * 0.25, h * 0.65);
    return [{ x, y: -off }, { x: x + (ltr ? 10 : -10), y: stop, pause: rand(2, 4) }, { x, y: h + off }];
  }
  if (kind === "top") { const y = rand(h * 0.08, h * 0.3); return [{ x: ltr ? -off : w + off, y }, { x: ltr ? w + off : -off, y: y + rand(-20, 40) }]; }
  const y = h - SIZE - rand(0, 14);
  return [{ x: ltr ? -off : w + off, y }, { x: ltr ? w + off : -off, y }];
}

export default function Walker({ mine, mineName, others }: { mine: number | null; mineName: string; others: Owner[] }) {
  const pathname = usePathname();
  const [on, setOn] = useState(true);
  const [trip, setTrip] = useState<Trip | null>(null);
  const count = useRef(0);
  const el = useRef<HTMLDivElement>(null);
  const blocked = pathname.startsWith("/combate");

  useEffect(() => {
    setOn(walkerEnabled());
    const f = () => setOn(walkerEnabled());
    window.addEventListener(WALKER_EVENT, f);
    return () => window.removeEventListener(WALKER_EVENT, f);
  }, []);

  useEffect(() => {
    if (!on || blocked || !(mine || others.length)) { setTrip(null); return; }
    let timer: ReturnType<typeof setTimeout>;
    const schedule = (first: boolean) => {
      timer = setTimeout(() => {
        if (document.visibilityState === "visible") {
          const useMine = mine && (others.length === 0 || Math.random() < 0.55);
          const o: Owner | undefined = useMine ? { id: mine!, name: mineName } : pick(others);
          if (o?.id) {
            const pts = makePath(window.innerWidth, window.innerHeight);
            setTrip({ n: ++count.current, id: o.id, owner: o.name, fallback: false, flip: pts[pts.length - 1].x > pts[0].x, pts });
          }
        }
        schedule(false);
      }, (first ? rand(8, 20) : rand(45, 110)) * 1000);
    };
    const onVis = () => { if (document.visibilityState !== "visible") setTrip(null); };
    document.addEventListener("visibilitychange", onVis);
    schedule(true);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", onVis); };
  }, [on, blocked, mine, mineName, others]);

  // Anima la trayectoria: velocidad constante entre puntos y paradas donde toque
  useEffect(() => {
    const node = el.current;
    if (!trip || !node) return;
    const SPEED = 85; // px por segundo
    const frames: { x: number; y: number; t: number }[] = [];
    let t = 0;
    trip.pts.forEach((p, i) => {
      if (i > 0) { const q = trip.pts[i - 1]; t += Math.hypot(p.x - q.x, p.y - q.y) / SPEED; }
      frames.push({ x: p.x, y: p.y, t });
      if (p.pause) { t += p.pause; frames.push({ x: p.x, y: p.y, t }); }
    });
    const anim = node.animate(
      frames.map((f) => ({ transform: `translate(${f.x}px, ${f.y}px)`, offset: f.t / t })),
      { duration: t * 1000, easing: "linear", fill: "both" },
    );
    anim.onfinish = () => setTrip(null);
    return () => anim.cancel();
  }, [trip]);

  if (!on || blocked || !trip) return null;
  const [p0] = trip.pts;
  return (
    <div className="walker-lane" aria-hidden="true">
      <div key={trip.n} ref={el} className="walker" style={{ transform: `translate(${p0.x}px, ${p0.y}px)` }}>
        <span className="walker-tip">{trip.owner}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={trip.fallback ? spriteUrl(trip.id) : battleSpriteUrl(trip.id)} alt="" draggable={false} className={`walker-img ${trip.flip ? "flip" : ""}`}
          onError={() => setTrip((t) => (t && !t.fallback ? { ...t, fallback: true } : t))} />
      </div>
    </div>
  );
}
