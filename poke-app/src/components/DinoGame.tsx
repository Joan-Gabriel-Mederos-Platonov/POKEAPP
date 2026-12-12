"use client";
// Poke KBT · src/components/DinoGame.tsx
// Pokésalto: juego de saltar para la portada. El corredor es el Pokémon favorito del perfil (Pikachu si no hay) y el
// paisaje toma los colores de su tipo. Saltar: espacio / flecha arriba / clic / toque. Agacharse: flecha abajo / S, o
// mantener el dedo en el tercio inferior del juego. Récord en localStorage, pausa con la pestaña oculta, el sprite se
// precarga y, si no carga, el juego sigue con una bola. Los toques solo afectan al lienzo (el scroll no se bloquea).
import { useEffect, useRef, useState } from "react";
import { spriteUrl } from "@/lib/pokemon";

const BEST_KEY = "poke-saltos-best";
// Tono (HSL) del paisaje según el tipo favorito.
const HUE: Record<string, number> = {
  normal: 35, fire: 8, water: 205, electric: 48, grass: 120, ice: 185, fighting: 0, poison: 285, ground: 32, flying: 225,
  psychic: 320, bug: 85, rock: 40, ghost: 265, dragon: 250, dark: 230, steel: 200, fairy: 335,
};
type Kind = "rock" | "bird-low" | "bird-high";
type Obs = { x: number; w: number; h: number; kind: Kind; y: number; ph: number };
type Part = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: string };

export default function DinoGame({ pokemon, type }: { pokemon: number | null; type: string | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [best, setBest] = useState(0);
  const [score, setScore] = useState(0);
  const bestRef = useRef(0);
  const jumpRef = useRef<() => void>(() => {});
  const duckRef = useRef<(on: boolean) => void>(() => {});

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 960, H = 280, GROUND = 224, SIZE = 64, sf = 1;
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
    const text = col("--text", "#fff"), muted = col("--muted", "#888");
    const hue = HUE[type ?? ""] ?? 210;
    const hs = (l: number, s = 55, a = 1) => `hsla(${hue}, ${s}%, ${l}%, ${a})`;

    let state: "idle" | "run" | "over" = "idle";
    let y = 0, vy = 0, speed = 230, dist = 0, nextObs = 0, last = 0, raf = 0, shown = 0, t = 0, shake = 0, level = 1, banner = 0;
    let ducking = false, wasAir = false, squash = 0;
    let obs: Obs[] = [], parts: Part[] = [];
    // Nubes y estrellas fijas (posiciones relativas) para no generar nada por fotograma.
    const clouds = Array.from({ length: 6 }, (_, i) => ({ x: i / 6, y: 0.1 + ((i * 37) % 30) / 100, s: 0.7 + (i % 3) * 0.3 }));
    const stars = Array.from({ length: 28 }, (_, i) => ({ x: ((i * 53) % 100) / 100, y: ((i * 29) % 55) / 100, r: 0.6 + (i % 3) * 0.5 }));

    const reset = () => { y = 0; vy = 0; speed = 230; dist = 0; obs = []; parts = []; nextObs = W * 0.7; shown = 0; level = 1; banner = 0; ducking = false; };
    const jump = () => {
      if (state !== "run") { reset(); state = "run"; last = performance.now(); return; }
      if (y === 0) { vy = 640; squash = -0.25; dust(8); }
    };
    jumpRef.current = jump;
    duckRef.current = (on) => { ducking = on && state === "run"; };

    const dust = (n: number) => {
      for (let i = 0; i < n; i++) parts.push({ x: 70 + (Math.random() - 0.5) * 24, y: GROUND, vx: -40 - Math.random() * 80, vy: 30 + Math.random() * 60, life: 0.45, max: 0.45, r: 2 + Math.random() * 2.5, c: hs(80, 20, 0.8) });
    };
    const burst = (px: number, py: number) => {
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 220;
        parts.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 80, life: 0.7, max: 0.7, r: 2 + Math.random() * 3, c: i % 2 ? "#ffd54a" : "#ff6b4a" });
      }
    };

    const spawn = () => {
      const score = dist / 10;
      const roll = Math.random();
      if (score > 250 && roll < 0.22) {
        // Pájaro alto: hay que agacharse
        obs.push({ x: W + 30, w: 40, h: 26, kind: "bird-high", y: GROUND - SIZE * 0.82 - 26, ph: Math.random() * 6 });
      } else if (score > 90 && roll < 0.45) {
        // Pájaro bajo: hay que saltarlo
        obs.push({ x: W + 30, w: 40, h: 26, kind: "bird-low", y: GROUND - 34 - Math.random() * 10, ph: Math.random() * 6 });
      } else {
        const n = score > 140 && roll > 0.82 ? 3 : score > 40 && roll > 0.55 ? 2 : 1;
        for (let i = 0; i < n; i++) obs.push({ x: W + 30 + i * 26, w: 24, h: 28 + Math.random() * 26 + (n > 1 ? 0 : 6), kind: "rock", y: 0, ph: 0 });
      }
      nextObs = speed * 0.95 + 120 + Math.random() * 220;
    };

    const step = (dt: number) => {
      const score = dist / 10;
      level = 1 + Math.floor(score / 150);
      speed = Math.min(240 + score * 0.9, 640) * sf;
      dist += (speed / sf) * dt;
      vy -= 1750 * dt; y = Math.max(0, y + vy * dt);
      if (y === 0) { vy = 0; if (wasAir) { squash = 0.3; dust(6); } }
      wasAir = y > 0;
      if (y > 0) ducking = false;
      for (const o of obs) o.x -= (speed + (o.kind !== "rock" ? 70 * sf : 0)) * dt;
      obs = obs.filter((o) => o.x + o.w > -20);
      nextObs -= speed * dt;
      if (nextObs <= 0) spawn();
      if (y === 0 && Math.floor(t * 12) % 3 === 0 && Math.random() < 0.3) dust(1);
      const s = Math.floor(dist / 10);
      if (s !== shown) {
        if (Math.floor(s / 100) > Math.floor(shown / 100)) banner = 1.2;
        shown = s; setScore(s);
      }
      // Colisión con margen de cortesía
      const px = 70, pw = SIZE * 0.42, ph = (ducking ? 0.42 : 0.7) * SIZE, py = GROUND - y - ph - 6;
      for (const o of obs) {
        const oy = o.kind === "rock" ? GROUND - o.h : o.y;
        if (px + pw / 2 - 3 > o.x + 3 && px - pw / 2 + 3 < o.x + o.w - 3 && py + ph - 4 > oy + 3 && py + 4 < oy + o.h - 3) {
          state = "over"; shake = 0.35; burst(px, py + ph / 2);
          if (s > bestRef.current) { bestRef.current = s; setBest(s); try { localStorage.setItem(BEST_KEY, String(s)); } catch { /* nada */ } }
        }
      }
    };

    const drawBg = () => {
      const nf = Math.max(0, Math.min(1, (Math.sin(dist / 10 / 90 - 1.2) - 0.35) * 2.2));
      const g = ctx.createLinearGradient(0, 0, 0, GROUND);
      g.addColorStop(0, hs(72 - nf * 50, 60, 1)); g.addColorStop(1, hs(88 - nf * 62, 45, 1));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (nf > 0.05) { ctx.fillStyle = `rgba(255,255,255,${nf})`; for (const s of stars) { ctx.beginPath(); ctx.arc(s.x * W, s.y * GROUND, s.r, 0, 7); ctx.fill(); } }
      // Sol / luna
      ctx.fillStyle = nf > 0.5 ? "#f3f0d8" : "#fff3b0"; ctx.beginPath(); ctx.arc(W * 0.82, 52 + nf * 10, 20, 0, 7); ctx.fill();
      // Nubes (parallax lento)
      ctx.fillStyle = `rgba(255,255,255,${0.75 - nf * 0.5})`;
      for (const c of clouds) {
        const cx = (((c.x * W - dist * 0.18 * c.s) % (W + 120)) + W + 120) % (W + 120) - 60, cy = c.y * GROUND;
        ctx.beginPath(); ctx.ellipse(cx, cy, 28 * c.s, 9 * c.s, 0, 0, 7); ctx.ellipse(cx + 16 * c.s, cy - 6 * c.s, 18 * c.s, 9 * c.s, 0, 0, 7); ctx.fill();
      }
      // Dos capas de colinas
      for (const [k, sp, amp, l] of [[0, 0.25, 34, 52 - nf * 30], [1, 0.55, 24, 42 - nf * 26]] as const) {
        ctx.fillStyle = hs(l, 38); ctx.beginPath(); ctx.moveTo(0, GROUND);
        for (let x = 0; x <= W; x += 12) ctx.lineTo(x, GROUND - 22 - amp * (0.55 + 0.45 * Math.sin((x + dist * sp) / (70 + k * 40) + k * 2)));
        ctx.lineTo(W, GROUND); ctx.fill();
      }
      // Suelo
      ctx.fillStyle = hs(30 - nf * 12, 40); ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = hs(46 - nf * 16, 50); ctx.fillRect(0, GROUND, W, 5);
      ctx.fillStyle = hs(38 - nf * 14, 40);
      for (let i = 0; i < 24; i++) { const x = (((i * 61 - dist * 1.0) % (W + 40)) + W + 40) % (W + 40) - 20; ctx.fillRect(x, GROUND + 14 + (i % 3) * 12, 14 + (i % 4) * 4, 3); }
    };

    const draw = () => {
      ctx.save();
      if (shake > 0) ctx.translate((Math.random() - 0.5) * 10 * shake, (Math.random() - 0.5) * 10 * shake);
      drawBg();
      for (const o of obs) {
        if (o.kind === "rock") {
          const top = GROUND - o.h;
          ctx.fillStyle = hs(28, 12); ctx.beginPath(); ctx.roundRect(o.x, top, o.w, o.h, 8); ctx.fill();
          ctx.fillStyle = hs(42, 14); ctx.beginPath(); ctx.roundRect(o.x + 3, top + 3, o.w * 0.35, o.h * 0.5, 5); ctx.fill();
        } else {
          const flap = Math.sin(t * 16 + o.ph) * 9;
          ctx.fillStyle = "#3a2c4a";
          ctx.beginPath(); ctx.ellipse(o.x + 20, o.y + 14, 14, 8, 0, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.moveTo(o.x + 12, o.y + 12); ctx.lineTo(o.x + 4, o.y + 12 - flap - 6); ctx.lineTo(o.x + 24, o.y + 10); ctx.fill();
          ctx.beginPath(); ctx.moveTo(o.x + 22, o.y + 12); ctx.lineTo(o.x + 34, o.y + 12 - flap - 6); ctx.lineTo(o.x + 14, o.y + 10); ctx.fill();
          ctx.fillStyle = "#ffd54a"; ctx.fillRect(o.x - 2, o.y + 12, 6, 3);
          ctx.fillStyle = "#fff"; ctx.fillRect(o.x + 4, o.y + 10, 3, 3);
        }
      }
      for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      // Corredor: sombra, squash & stretch, inclinación en el aire
      const run = state === "run" && y === 0;
      const bob = run ? Math.abs(Math.sin(t * 14)) * 4 : 0;
      const sh = Math.max(0.35, 1 - y / 220);
      ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(70, GROUND + 2, SIZE * 0.32 * sh, 4 * sh, 0, 0, 7); ctx.fill();
      ctx.save();
      ctx.translate(70, GROUND - y - bob + 2);
      const sy = (ducking ? 0.62 : 1) * (1 + squash), sx = (ducking ? 1.2 : 1) * (1 - squash * 0.7);
      ctx.rotate(state === "over" ? 0.5 : y > 0 ? -Math.min(0.25, vy / 2600) : 0);
      ctx.scale(sx, sy);
      if (ready) { ctx.imageSmoothingEnabled = false; ctx.drawImage(img, -SIZE / 2, -SIZE + 4, SIZE, SIZE); }
      else { ctx.fillStyle = text; ctx.beginPath(); ctx.arc(0, -SIZE / 2, SIZE / 3, 0, 7); ctx.fill(); }
      ctx.restore();
      ctx.restore();
      // Marcador
      const flash = banner > 0 && Math.floor(banner * 8) % 2 === 0;
      ctx.textAlign = "right"; ctx.font = "800 24px ui-monospace, monospace";
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillText(String(Math.floor(dist / 10)).padStart(5, "0"), W - 13, 33);
      ctx.fillStyle = flash ? "#ffd54a" : "#fff"; ctx.fillText(String(Math.floor(dist / 10)).padStart(5, "0"), W - 15, 31);
      ctx.font = "13px ui-monospace, monospace"; ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.fillText(`MÁX ${String(bestRef.current).padStart(5, "0")}   NIVEL ${level}`, W - 15, 52);
      if (banner > 0) { ctx.textAlign = "center"; ctx.globalAlpha = Math.min(1, banner); ctx.font = "800 20px sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(`¡${Math.floor(dist / 1000) * 100} puntos!`, W / 2, 56); ctx.globalAlpha = 1; }
      if (state !== "run") {
        ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(0, 0, W, GROUND);
        ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = "800 26px sans-serif";
        ctx.fillText(state === "idle" ? "Toca para empezar" : "¡Has chocado!", W / 2, GROUND / 2 - 8);
        ctx.font = "14px sans-serif"; ctx.fillStyle = "rgba(255,255,255,.85)";
        ctx.fillText(state === "idle" ? "Salta: espacio o toque · Agáchate: ↓ o mantén abajo" : "Toca para reintentar", W / 2, GROUND / 2 + 20);
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now;
      t += dt;
      squash *= Math.pow(0.0005, dt);
      if (shake > 0) shake = Math.max(0, shake - dt);
      if (banner > 0) banner = Math.max(0, banner - dt);
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt; }
      parts = parts.filter((p) => p.life > 0);
      if (state === "run") step(dt); else if (state === "idle") dist += 40 * dt * 10 * 0.1;
      draw();
    };
    raf = requestAnimationFrame(loop);

    const onVis = () => {
      cancelAnimationFrame(raf); last = 0;
      if (document.hidden) { if (state === "run") state = "idle"; }
      else raf = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onVis); };
  }, [pokemon, type]);

  return (
    <div className="dino">
      <div className="dino-top"><h2>Pokésalto</h2><span className="mono small muted">{score} · récord {best}</span></div>
      <canvas
        ref={ref} className="dino-canvas" tabIndex={0} role="img"
        aria-label="Pokésalto: salta con espacio, clic o toque; agáchate con la flecha abajo"
        onPointerDown={(e) => {
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          if ((e.clientY - r.top) / r.height > 0.68) duckRef.current(true); // tercio inferior: agacharse
          jumpRef.current();
        }}
        onPointerUp={() => duckRef.current(false)}
        onPointerCancel={() => duckRef.current(false)}
        onPointerLeave={() => duckRef.current(false)}
        onKeyDown={(e) => {
          if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); jumpRef.current(); }
          if (e.code === "ArrowDown" || e.code === "KeyS") { e.preventDefault(); duckRef.current(true); }
        }}
        onKeyUp={(e) => { if (e.code === "ArrowDown" || e.code === "KeyS") duckRef.current(false); }}
      />
      <p className="dino-hint small muted">Espacio, clic o toque para saltar · ↓ o mantener abajo para agacharte. Tu Pokémon favorito es el corredor.</p>
    </div>
  );
}
