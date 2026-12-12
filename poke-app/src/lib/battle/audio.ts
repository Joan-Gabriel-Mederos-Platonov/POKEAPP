"use client";
// Poke KBT · src/lib/battle/audio.ts
// Música y efectos de sonido de los combates, generados en el navegador con Web Audio (estilo chiptune).
// Todo es original y se crea con código: no se descarga ningún archivo de audio.
// El navegador solo deja sonar audio después de que la persona toque algo en la página.

type Note = [step: number, midi: number, len: number];
type Song = { name: string; bpm: number; chords: [root: number, minor: boolean][]; lead: Note[][] };

// Tres temas originales de 4 compases (16 semicorcheas por compás) que se repiten
const SONGS: Song[] = [
  {
    name: "Duelo", bpm: 168, chords: [[45, true], [41, false], [43, false], [40, false]],
    lead: [
      [[0, 81, 4], [4, 84, 2], [6, 83, 2], [8, 81, 4], [12, 76, 4]],
      [[0, 77, 4], [4, 81, 2], [6, 84, 2], [8, 86, 6], [14, 84, 2]],
      [[0, 83, 4], [4, 79, 4], [8, 86, 4], [12, 83, 4]],
      [[0, 80, 6], [6, 83, 2], [8, 88, 8]],
    ],
  },
  {
    name: "Rival", bpm: 176, chords: [[38, true], [46, false], [48, false], [45, false]],
    lead: [
      [[0, 74, 2], [2, 77, 2], [4, 81, 4], [8, 79, 2], [10, 77, 2], [12, 76, 4]],
      [[0, 77, 4], [4, 74, 4], [8, 70, 4], [12, 74, 4]],
      [[0, 76, 2], [2, 79, 2], [4, 84, 4], [8, 82, 2], [10, 81, 2], [12, 79, 4]],
      [[0, 81, 4], [4, 76, 4], [8, 73, 4], [12, 76, 4]],
    ],
  },
  {
    name: "Cumbre", bpm: 152, chords: [[40, true], [48, false], [50, false], [47, false]],
    lead: [
      [[0, 76, 6], [6, 79, 2], [8, 83, 4], [12, 81, 4]],
      [[0, 79, 4], [4, 76, 4], [8, 72, 8]],
      [[0, 74, 4], [4, 78, 4], [8, 81, 4], [12, 86, 4]],
      [[0, 75, 4], [4, 78, 4], [8, 83, 8]],
    ],
  },
];

const KEY = "pk_battle_sound";
const freq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let noise: AudioBuffer | null = null;
let pulse: PeriodicWave | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let wantSong: number | null = null;
let listening = false;

export function soundEnabled() {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

function setup() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = soundEnabled() ? 1 : 0; master.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = 0.11; musicGain.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Onda cuadrada con ciclo del 25 % (el sonido típico de las consolas portátiles)
  const n = 32, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25);
  pulse = ctx.createPeriodicWave(re, im);
  return ctx;
}

/** Hay que llamarlo desde un clic o una tecla: activa el audio y, si estaba pedida, arranca la música. */
export function unlockAudio() {
  const c = setup();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  if (wantSong !== null && !timer) startLoop(wantSong);
}

function listenForUnlock() {
  if (listening || typeof document === "undefined") return;
  listening = true;
  const go = () => { unlockAudio(); if (ctx?.state === "running") { document.removeEventListener("pointerdown", go); document.removeEventListener("keydown", go); listening = false; } };
  document.addEventListener("pointerdown", go);
  document.addEventListener("keydown", go);
}

export function setSoundEnabled(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {}
  if (on) unlockAudio();
  if (master && ctx) master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.05);
}

function tone(type: OscillatorType | "pulse", f: number, t: number, len: number, vol: number, out: AudioNode, slideTo?: number) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  if (type === "pulse" && pulse) o.setPeriodicWave(pulse); else o.type = type === "pulse" ? "square" : type;
  o.frequency.setValueAtTime(f, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + len + 0.02);
}
function hiss(t: number, len: number, vol: number, out: AudioNode, filter: BiquadFilterType = "highpass", fq = 6000) {
  if (!ctx || !noise) return;
  const s = ctx.createBufferSource(); s.buffer = noise;
  const f = ctx.createBiquadFilter(); f.type = filter; f.frequency.value = fq;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
}

function startLoop(songIdx: number) {
  if (!ctx || !musicGain) return;
  const song = SONGS[songIdx % SONGS.length];
  const stepLen = 60 / song.bpm / 4;
  let step = 0;
  let next = ctx.currentTime + 0.1;
  const out = musicGain;
  musicGain.gain.cancelScheduledValues(ctx.currentTime);
  musicGain.gain.setValueAtTime(0.11, ctx.currentTime);
  const schedule = () => {
    if (!ctx) return;
    while (next < ctx.currentTime + 0.12) {
      const bar = Math.floor(step / 16) % 4, s = step % 16, pass = Math.floor(step / 64);
      const [root, minor] = song.chords[bar];
      const chord = [0, minor ? 3 : 4, 7, 12];
      // Bajo (triangular): corcheas fundamental / quinta
      if (s % 2 === 0) tone("triangle", freq(root + (s % 4 === 0 ? 0 : s % 8 === 2 ? 12 : 7)), next, stepLen * 1.8, 0.55, out);
      // Arpegio suave en semicorcheas
      tone("pulse", freq(root + 24 + chord[s % 4]), next, stepLen * 0.9, 0.09, out);
      // Melodía (descansa una de cada cuatro vueltas)
      if (pass % 4 !== 3) for (const [at, m, len] of song.lead[bar]) if (at === s) tone("pulse", freq(m), next, stepLen * len * 0.95, 0.22, out);
      // Batería: bombo, caja y charles
      if (s % 8 === 0) tone("sine", 150, next, 0.18, 0.9, out, 45);
      if (s % 8 === 4) hiss(next, 0.12, 0.35, out, "bandpass", 1800);
      if (s % 2 === 0) hiss(next, 0.035, 0.12, out);
      next += stepLen; step++;
    }
  };
  schedule();
  timer = setInterval(schedule, 25);
}

/** Empieza la música del combate. La semilla elige el tema (los dos jugadores oyen el mismo). */
export function startMusic(seed: string) {
  let h = 0; for (const ch of seed) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  stopMusic();
  wantSong = Math.abs(h) % SONGS.length;
  if (ctx?.state === "running") startLoop(wantSong);
  else listenForUnlock();
}
export function stopMusic(fade = false) {
  wantSong = null;
  if (timer) { clearInterval(timer); timer = null; }
  if (ctx && musicGain) {
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setTargetAtTime(0, ctx.currentTime, fade ? 0.4 : 0.03);
  }
}

export type Sfx = "physical" | "special" | "status" | "hit" | "crit" | "faint" | "switch" | "heal" | "up" | "down" | "win" | "lose";
/** Efecto de sonido corto. */
export function sfx(name: Sfx) {
  if (!ctx || ctx.state !== "running" || !master) return;
  const t = ctx.currentTime + 0.01, out = master, v = 0.5;
  switch (name) {
    case "physical": hiss(t, 0.12, v * 0.8, out, "lowpass", 1200); tone("square", 220, t, 0.1, v * 0.4, out, 110); break;
    case "special": tone("pulse", 300, t, 0.35, v * 0.5, out, 1200); hiss(t + 0.1, 0.25, v * 0.3, out, "bandpass", 3000); break;
    case "status": [0, 4, 7, 12].forEach((n, i) => tone("pulse", freq(72 + n), t + i * 0.06, 0.12, v * 0.4, out)); break;
    case "hit": hiss(t, 0.16, v, out, "lowpass", 900); tone("square", 140, t, 0.12, v * 0.5, out, 60); break;
    case "crit": hiss(t, 0.25, v * 1.1, out, "lowpass", 2500); tone("sawtooth", 400, t, 0.2, v * 0.4, out, 80); break;
    case "faint": tone("square", 600, t, 0.7, v * 0.45, out, 70); break;
    case "switch": tone("pulse", freq(79), t, 0.07, v * 0.4, out); tone("pulse", freq(86), t + 0.07, 0.1, v * 0.4, out); break;
    case "heal": [0, 7, 12, 19].forEach((n, i) => tone("sine", freq(76 + n), t + i * 0.07, 0.18, v * 0.5, out)); break;
    case "up": tone("pulse", 400, t, 0.25, v * 0.35, out, 900); break;
    case "down": tone("pulse", 800, t, 0.25, v * 0.35, out, 300); break;
    case "win": [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36], [79, 0.6], [84, 0.72]].forEach(([n, d]) => tone("pulse", freq(n), t + d, 0.22, v * 0.5, out)); break;
    case "lose": [[67, 0], [63, 0.2], [60, 0.4], [55, 0.6]].forEach(([n, d]) => tone("triangle", freq(n), t + d, 0.3, v * 0.6, out)); break;
  }
}

/** Sonido de un movimiento según su tipo (y si es de estado, un "power-up"). */
export function moveSfx(type: string, cat: string) {
  if (!ctx || ctx.state !== "running" || !master) return;
  const t = ctx.currentTime + 0.01, out = master, v = 0.5;
  if (cat === "estado") { sfx("status"); return; }
  switch (type) {
    case "fire": hiss(t, 0.5, v * 0.9, out, "bandpass", 1800); tone("sawtooth", 160, t, 0.4, v * 0.3, out, 500); break;
    case "water": for (let i = 0; i < 4; i++) tone("sine", 500 + i * 160, t + i * 0.07, 0.12, v * 0.5, out, 900 + i * 200); hiss(t, 0.35, v * 0.4, out, "highpass", 2500); break;
    case "electric": for (let i = 0; i < 6; i++) tone("square", 900 + (i % 2) * 700, t + i * 0.04, 0.05, v * 0.4, out); hiss(t, 0.3, v * 0.5, out, "highpass", 4000); break;
    case "grass": hiss(t, 0.3, v * 0.7, out, "bandpass", 3500); tone("triangle", 300, t, 0.25, v * 0.4, out, 700); break;
    case "ice": [84, 88, 91, 96].forEach((n, i) => tone("sine", freq(n), t + i * 0.05, 0.25, v * 0.5, out)); break;
    case "fighting": hiss(t, 0.1, v * 1.1, out, "lowpass", 700); tone("square", 110, t, 0.15, v * 0.6, out, 50); hiss(t + 0.15, 0.1, v * 1.1, out, "lowpass", 700); break;
    case "poison": tone("sawtooth", 200, t, 0.4, v * 0.35, out, 120); hiss(t, 0.35, v * 0.4, out, "bandpass", 900); break;
    case "ground": case "rock": hiss(t, 0.45, v * 1.1, out, "lowpass", 500); tone("square", 70, t, 0.4, v * 0.6, out, 35); break;
    case "flying": hiss(t, 0.35, v * 0.8, out, "bandpass", 2200); tone("triangle", 500, t, 0.3, v * 0.3, out, 900); break;
    case "psychic": tone("sine", 300, t, 0.5, v * 0.5, out, 1100); tone("sine", 450, t + 0.05, 0.5, v * 0.4, out, 1500); break;
    case "bug": for (let i = 0; i < 5; i++) tone("sawtooth", 700 + (i % 2) * 120, t + i * 0.05, 0.06, v * 0.3, out); break;
    case "ghost": tone("triangle", 200, t, 0.6, v * 0.5, out, 90); hiss(t, 0.5, v * 0.3, out, "bandpass", 600); break;
    case "dragon": tone("sawtooth", 120, t, 0.6, v * 0.5, out, 260); hiss(t, 0.5, v * 0.7, out, "lowpass", 1500); break;
    case "dark": tone("square", 180, t, 0.35, v * 0.5, out, 60); hiss(t, 0.3, v * 0.6, out, "lowpass", 800); break;
    case "steel": tone("square", 1200, t, 0.05, v * 0.5, out); tone("square", 1800, t + 0.04, 0.2, v * 0.4, out, 1500); hiss(t, 0.15, v * 0.6, out, "highpass", 3000); break;
    case "fairy": [88, 91, 95, 100].forEach((n, i) => tone("pulse", freq(n), t + i * 0.06, 0.2, v * 0.4, out)); break;
    default: sfx(cat === "especial" ? "special" : "physical");
  }
}
