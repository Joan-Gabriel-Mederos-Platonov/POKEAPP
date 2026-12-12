"use client";
// Poke KBT · src/components/DinoGame.tsx
// Juego tipo «dinosaurio de Chrome» para la portada: el corredor es el Pokémon favorito del perfil (Pikachu si no hay).
// Salto con espacio, clic o toque (solo sobre el juego, así que el scroll del móvil sigue funcionando). Récord en
// localStorage. Se pausa con la pestaña oculta. El sprite se precarga; si no carga, se dibuja una bola y el juego sigue.
import { useEffect, useRef, useState } from "react";
import { spriteUrl } from "@/lib/pokemon";

const BEST_KEY = "poke-dino-best";

type Obs = { x: number; w: number; h: number };

export default function DinoGame({ pokemon }: { pokemon: number | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [best, setBest] = useState(0);
  const [score, setScore] = useState(0);
  const bestRef = useRef(0);
  const jumpRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Lienzo ancho: ocupa todo el ancho del contenedor; se recalcula al cambiar el tamaño de la ventana.
    let W = 960, H = 280, GROUND = 220, SIZE = 64, sf = 1;
    const fit = () => {
      W = Math.max(280, canvas.clientWidth); H = Math.max(200, canvas.clientHeight);
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      GROUND = H - 56; SIZE = H < 250 ? 56 : 64; sf = Math.min(Math.max(W / 700, 0.85), 1.7);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    try { bestRef.current = Number(localStorage.getItem(BEST_KEY)) || 0; setBest(bestRef.current); } catch { /* sin almacenamiento */ }

    const img = new Image();
    let ready = false;
    img.onload = () => { ready = true; };
    img.src = spriteUrl(pokemon ?? 25);

    const css = getComputedStyle(document.documentElement);
    const col = (n: string, d: string) => css.getPropertyValue(n).trim() || d;
    const red = col("--red-1", "#e53935"), text = col("--text", "#fff"), muted = col("--muted", "#888"), border = col("--border", "#444");

    let state: "idle" | "run" | "over" = "idle";
    let y = 0, vy = 0, speed = 230, dist = 0, nextObs = 0, last = 0, raf = 0, shown = 0;
    let obs: Obs[] = [];

    const reset = () => { y = 0; vy = 0; speed = 230; dist = 0; obs = []; nextObs = W * 0.7; shown = 0; };
    const jump = () => {
      if (state === "idle" || state === "over") { reset(); state = "run"; last = performance.now(); vy = 0; return; }
      if (y === 0) vy = 620;
    };
    jumpRef.current = jump;

    const step = (dt: number) => {
      speed = Math.min(230 + dist / 14, 520) * sf;
      dist += (speed / sf) * dt;
      vy -= 1700 * dt; y = Math.max(0, y + vy * dt);
      if (y === 0) vy = 0;
      for (const o of obs) o.x -= speed * dt;
      obs = obs.filter((o) => o.x + o.w > -10);
      nextObs -= speed * dt;
      if (nextObs <= 0) {
        const h = 26 + Math.random() * 30, w = 20 + Math.random() * 18;
        obs.push({ x: W + 20, w, h });
        if (Math.random() < 0.25) obs.push({ x: W + 20 + w + 6, w: 20, h: 26 + Math.random() * 20 });
        nextObs = 240 * sf + Math.random() * 260 * sf + speed * 0.5;
      }
      const px = 70, pw = SIZE * 0.5, ph = SIZE * 0.7, py = GROUND - y - ph - 6;
      for (const o of obs) {
        if (px + pw / 2 + 2 > o.x && px - pw / 2 + 2 < o.x + o.w && py + ph > GROUND - o.h + 4) {
          state = "over";
          const s = Math.floor(dist / 10);
          if (s > bestRef.current) { bestRef.current = s; setBest(s); try { localStorage.setItem(BEST_KEY, String(s)); } catch { /* nada */ } }
        }
      }
      const s = Math.floor(dist / 10);
      if (s !== shown) { shown = s; setScore(s); }
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = border; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(W, GROUND); ctx.stroke();
      ctx.fillStyle = muted;
      for (let i = 0; i < 9; i++) ctx.fillRect(((i * 97 - dist * 0.6) % (W + 40) + W + 40) % (W + 40) - 20, GROUND + 14 + (i % 3) * 14, 18, 2);
      ctx.fillStyle = red;
      for (const o of obs) { ctx.beginPath(); ctx.roundRect(o.x, GROUND - o.h, o.w, o.h, 6); ctx.fill(); }
      const bob = state === "run" && y === 0 ? Math.sin(dist / 14) * 2 : 0;
      const dy = GROUND - y - SIZE + 4 + bob;
      if (ready) { ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 70 - SIZE / 2, dy, SIZE, SIZE); }
      else { ctx.fillStyle = text; ctx.beginPath(); ctx.arc(70, dy + SIZE / 2, SIZE / 3, 0, 7); ctx.fill(); }
      ctx.fillStyle = text; ctx.font = "700 20px ui-monospace, monospace"; ctx.textAlign = "right";
      ctx.fillText(String(Math.floor(dist / 10)).padStart(5, "0"), W - 14, 30);
      ctx.fillStyle = muted; ctx.font = "13px ui-monospace, monospace";
      ctx.fillText(`MÁX ${String(bestRef.current).padStart(5, "0")}`, W - 14, 50);
      if (state !== "run") {
        ctx.fillStyle = text; ctx.textAlign = "center"; ctx.font = "700 22px sans-serif";
        ctx.fillText(state === "idle" ? "Toca para empezar" : "Fin del juego", W / 2, H / 2 - 20);
        if (state === "over") { ctx.fillStyle = muted; ctx.font = "15px sans-serif"; ctx.fillText("Toca para reintentar", W / 2, H / 2 + 8); }
      }
    };

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (state === "run") {
        const dt = Math.min((t - last) / 1000, 0.05); last = t;
        step(dt);
      }
      draw();
    };
    raf = requestAnimationFrame(loop);

    const onVis = () => {
      if (document.hidden) { cancelAnimationFrame(raf); if (state === "run") state = "idle"; }
      else { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onVis); };
  }, [pokemon]);

  return (
    <div className="dino">
      <div className="dino-top"><h2>Corre, Pokémon</h2><span className="mono small muted">{score} · récord {best}</span></div>
      <canvas
        ref={ref} className="dino-canvas" tabIndex={0} role="img"
        aria-label="Juego: salta los obstáculos con espacio, clic o toque"
        onPointerDown={(e) => { e.preventDefault(); jumpRef.current(); }}
        onKeyDown={(e) => { if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); jumpRef.current(); } }}
      />
      <p className="dino-hint small muted">Espacio, clic o toque para saltar. Tu Pokémon favorito es el corredor.</p>
    </div>
  );
}
