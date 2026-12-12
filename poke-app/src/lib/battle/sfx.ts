// Poke KBT · src/lib/battle/sfx.ts
// Efectos de sonido de los ataques, sintetizados con Web Audio (sin archivos, sin licencias).
// Showdown no tiene sonido por movimiento (solo gritos y música de los juegos), así que están hechos aquí.
// Cada ataque suena según su "familia" (puñetazo, corte, rayo, explosión, ola…) y su tipo.
import { audioKit, sfx } from "./audio";

type Kit = NonNullable<ReturnType<typeof audioKit>>;
const V = 0.55;

/** Ruido filtrado con barrido de frecuencia (el "ssshhh" de golpes, cortes, viento, fuego…). */
function sweep(k: Kit, t: number, dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, q = 1, attack = 0.005) {
  const s = k.ctx.createBufferSource(); s.buffer = k.noise;
  const f = k.ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  s.connect(f).connect(g).connect(k.out);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
}
/** Tono con barrido de altura y caída suave. */
function note(k: Kit, t: number, type: OscillatorType, f0: number, f1: number, dur: number, vol: number, attack = 0.006) {
  const o = k.ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g).connect(k.out); o.start(t); o.stop(t + dur + 0.03);
}
/** Golpe sordo: cuerpo grave que cae + chasquido. */
function thump(k: Kit, t: number, vol = V, low = 55, high = 170, dur = 0.22) {
  note(k, t, "sine", high, low, dur, vol * 1.1, 0.002);
  sweep(k, t, 0.06, vol * 0.7, "bandpass", 2500, 900, 0.8, 0.001);
}
const whoosh = (k: Kit, t: number, dur = 0.22, vol = V * 0.7, up = false) => sweep(k, t, dur, vol, "bandpass", up ? 400 : 3200, up ? 3200 : 400, 0.9, dur * 0.35);
const swish = (k: Kit, t: number, vol = V * 0.8) => { sweep(k, t, 0.16, vol, "highpass", 1500, 7000, 0.7, 0.03); note(k, t + 0.05, "triangle", 2600, 3400, 0.12, vol * 0.18); };
const boom = (k: Kit, t: number, dur = 0.9, vol = V) => { sweep(k, t, dur, vol * 1.2, "lowpass", 2400, 70, 0.8, 0.004); note(k, t, "sine", 120, 28, dur * 0.8, vol * 1.2, 0.003); };
const chime = (k: Kit, t: number, notes: number[], gap = 0.07, vol = V * 0.55, type: OscillatorType = "sine") => notes.forEach((f, i) => note(k, t + i * gap, type, f, f * 1.002, 0.35, vol));
const bubbles = (k: Kit, t: number, n = 6) => { for (let i = 0; i < n; i++) { const f = 350 + Math.random() * 600; note(k, t + i * 0.055 + Math.random() * 0.02, "sine", f, f * 2.2, 0.09, V * 0.5, 0.004); } sweep(k, t, 0.4, V * 0.25, "bandpass", 1200, 2500, 1.2); };
const zap = (k: Kit, t: number, n = 9) => { for (let i = 0; i < n; i++) note(k, t + i * 0.035, "sawtooth", 700 + Math.random() * 2400, 300 + Math.random() * 600, 0.05, V * 0.35, 0.001); sweep(k, t, 0.35, V * 0.35, "highpass", 5000, 2500); };
const pew = (k: Kit, t: number, from = 2200, to = 260, vol = V * 0.5) => note(k, t, "square", from, to, 0.22, vol, 0.002);
const beam = (k: Kit, t: number, dur = 0.7, vol = V) => { note(k, t, "sawtooth", 180, 900, dur, vol * 0.45, 0.12); note(k, t, "square", 360, 1800, dur, vol * 0.25, 0.12); sweep(k, t, dur, vol * 0.5, "bandpass", 800, 4500, 1.5, 0.15); };
const crackle = (k: Kit, t: number, dur = 0.55, vol = V) => { sweep(k, t, dur, vol * 0.9, "bandpass", 1400, 3000, 0.6, 0.08); for (let i = 0; i < 7; i++) sweep(k, t + Math.random() * dur, 0.04, vol * 0.7, "highpass", 3500, 6000, 0.5, 0.001); };

type Family = (k: Kit, t: number) => void;
const FAMILIES: [RegExp, Family][] = [
  [/punch|hammer|smash|slam|strike|knuckle|chop|fist|tackle|bodypress|bodyslam|headbutt|crash|pound|bulldoze|megahorn|stomp/, (k, t) => { whoosh(k, t, 0.12, V * 0.5); thump(k, t + 0.1, V * 1.1); }],
  [/kick|stomp|jumpkick|lowsweep|tailwhip|tail|whip|slap|pound|wrap|constrict/, (k, t) => { whoosh(k, t, 0.14, V * 0.6); thump(k, t + 0.11, V * 0.9, 70, 220, 0.16); sweep(k, t + 0.11, 0.1, V * 0.5, "highpass", 3000, 6000); }],
  [/slash|cut|claw|scratch|blade|razor|sword|leaf|wing|sacred|night|xscissor|fury|shell|psychocut|aerial/, (k, t) => { swish(k, t); swish(k, t + 0.1, V * 0.6); thump(k, t + 0.12, V * 0.35, 90, 200, 0.1); }],
  [/bite|fang|crunch|peck|drill|horn|needle|sting|pin|poke|dig|chomp/, (k, t) => { sweep(k, t, 0.05, V, "highpass", 2500, 5000, 0.5, 0.001); sweep(k, t + 0.09, 0.07, V, "highpass", 2000, 5500, 0.5, 0.001); thump(k, t + 0.09, V * 0.5, 80, 240, 0.12); }],
  [/hyperbeam|beam|ray|laser|cannon|gigaimpact|prismatic|photon|solar|sunsteel|moonblast|aurora|dazzling|zap|flash/, (k, t) => { beam(k, t); thump(k, t + 0.68, V * 0.9, 50, 140, 0.3); }],
  [/bomb|blast|explosion|selfdestruct|boom|burst|overheat|eruption|fusion|flare|inferno|magma|hurricane|dynamax|gmax|doomdesire|mindblown|steameruption|blowup/, (k, t) => { whoosh(k, t, 0.18, V * 0.5, true); boom(k, t + 0.18); }],
  [/surf|wave|hydro|torrent|splash|bubble|water|aqua|rain|scald|muddy|brine|dive|waterfall|crabhammer|origin|fishious|steam/, (k, t) => { bubbles(k, t); thump(k, t + 0.35, V * 0.5, 70, 200, 0.2); }],
  [/storm|quake|tornado|gust|wind|twister|sandstorm|blizzard|hail|fissure|rockslide|avalanche|stoneedge|rocktomb|powergem|earth|landsw|ancient|rockwrecker/, (k, t) => { sweep(k, t, 0.8, V * 0.9, "bandpass", 300, 1400, 1.4, 0.3); thump(k, t + 0.05, V * 0.6, 40, 110, 0.5); thump(k, t + 0.4, V * 0.6, 40, 110, 0.4); }],
  [/ball|bullet|shot|seed|missile|spit|spikecannon|arrow|egg|pulse|orb|sphere|gunk|sludge|mud|bone|rock|icicle|ice|barrage/, (k, t) => { pew(k, t); thump(k, t + 0.2, V * 0.6, 80, 260, 0.14); sweep(k, t + 0.2, 0.15, V * 0.4, "bandpass", 2500, 900); }],
  [/thunder|spark|volt|shock|discharge|plasma|nuzzle|electro|bolt|wild|charge|zing|thunderwave|lightning/, (k, t) => { zap(k, t); thump(k, t + 0.3, V * 0.4, 70, 200, 0.12); }],
  [/fire|flame|ember|burn|heat|blaze|fusion|sacredfire|pyro|incinerate|firelash|lavaplume|torch/, (k, t) => { crackle(k, t); whoosh(k, t, 0.5, V * 0.5, true); }],
  [/psy|confusion|hypnosis|dream|calm|mind|future|extrasensory|zen|photon|teleport|trick|wonder|synchronoise|expand|cosmic|telekin/, (k, t) => { note(k, t, "sine", 280, 1000, 0.5, V * 0.45, 0.1); note(k, t + 0.06, "sine", 420, 1500, 0.5, V * 0.35, 0.1); chime(k, t + 0.35, [1318, 1760], 0.08, V * 0.35); }],
  [/shadow|ghost|curse|lick|astonish|nightshade|spite|hex|phantom|poltergeist|moongeist|destinybond|grudge/, (k, t) => { note(k, t, "triangle", 330, 90, 0.7, V * 0.55, 0.15); sweep(k, t, 0.7, V * 0.3, "bandpass", 700, 250, 3, 0.2); }],
  [/poison|toxic|acid|sludge|venom|smog|belch|gunk|corrosive|malicious/, (k, t) => { bubbles(k, t, 5); note(k, t, "sawtooth", 260, 110, 0.4, V * 0.3, 0.05); }],
  [/dragon|outrage|roar|scale|draco|clangorous|dynamax|twister/, (k, t) => { note(k, t, "sawtooth", 90, 220, 0.5, V * 0.55, 0.12); sweep(k, t, 0.55, V * 0.6, "lowpass", 700, 2200, 1, 0.1); thump(k, t + 0.4, V * 0.7, 45, 130, 0.3); }],
  [/fairy|moonlight|sweetkiss|charm|disarmingvoice|babydoll|play|draining|dazzling|geomancy|sparkling/, (k, t) => chime(k, t, [1319, 1568, 1976, 2637], 0.06)],
  [/metal|iron|gyro|steel|flashcannon|bulletpunch|meteor|smart|gear|doubleiron|magnet|spinout|heavyslam/, (k, t) => { note(k, t, "square", 1500, 1480, 0.18, V * 0.4, 0.001); note(k, t, "square", 2260, 2240, 0.12, V * 0.3, 0.001); thump(k, t + 0.04, V * 0.8, 60, 190, 0.2); sweep(k, t, 0.15, V * 0.4, "highpass", 4000, 7000); }],
];
const TYPE_TEXTURE: Record<string, Family> = {
  fire: (k, t) => crackle(k, t, 0.45, V * 0.8), water: (k, t) => bubbles(k, t, 4), electric: (k, t) => zap(k, t, 6), grass: (k, t) => swish(k, t),
  ice: (k, t) => chime(k, t, [2093, 2637, 3136], 0.05, V * 0.4), fighting: (k, t) => thump(k, t, V), poison: (k, t) => bubbles(k, t, 3), ground: (k, t) => boom(k, t, 0.5, V * 0.8),
  rock: (k, t) => boom(k, t, 0.4, V * 0.7), flying: (k, t) => whoosh(k, t, 0.35), psychic: (k, t) => note(k, t, "sine", 300, 1300, 0.45, V * 0.45, 0.1), bug: (k, t) => zap(k, t, 4),
  ghost: (k, t) => note(k, t, "triangle", 300, 100, 0.6, V * 0.5, 0.12), dragon: (k, t) => note(k, t, "sawtooth", 100, 240, 0.45, V * 0.5, 0.1), dark: (k, t) => { whoosh(k, t, 0.25); thump(k, t + 0.15, V * 0.7, 45, 140, 0.25); },
  steel: (k, t) => { note(k, t, "square", 1800, 1780, 0.15, V * 0.35, 0.001); thump(k, t + 0.04, V * 0.7); }, fairy: (k, t) => chime(k, t, [1319, 1760, 2349], 0.06), normal: (k, t) => { whoosh(k, t, 0.12, V * 0.5); thump(k, t + 0.1); },
};

/** Sonido del movimiento `id` (id de Showdown, p. ej. "flamethrower") de tipo `type` y categoría `cat`. */
export function moveSound(id: string, type: string, cat: string) {
  const k = audioKit();
  if (!k) return;
  const t = k.ctx.currentTime + 0.02;
  if (cat === "estado") {
    // Los movimientos de estado suenan como "mejora": subida alegre (o grave si son de hacer daño al rival, como Tóxico)
    if (/toxic|spore|sleep|hypnosis|sing|yawn|thunderwave|glare|willowisp|confuse|supersonic|screech|growl|leer|tickle|charm|scaryface|swagger|flatter|taunt|torment|stringshot|sandattack|smokescreen|flash|haze|disable/.test(id)) { note(k, t, "square", 500, 160, 0.4, V * 0.4); note(k, t + 0.05, "triangle", 420, 120, 0.4, V * 0.35); }
    else if (/stealthrock|spikes|toxicspikes|stickyweb|reflect|lightscreen|auroraveil|safeguard|mist|protect|detect|endure|substitute|barrier|wish|rest|recover|roost|softboiled|synthesis|moonlight|morningsun|healbell|aromatherapy/.test(id)) chime(k, t, [523, 659, 784, 1046], 0.08);
    else chime(k, t, [440, 554, 659, 880], 0.06, V * 0.5, "triangle");
    return;
  }
  const fam = FAMILIES.find(([re]) => re.test(id));
  if (fam) { fam[1](k, t); return; }
  // Sin familia: textura del tipo, y si es especial un barrido extra
  (TYPE_TEXTURE[type] ?? TYPE_TEXTURE.normal)(k, t);
  if (cat === "especial") note(k, t + 0.2, "triangle", 900, 300, 0.2, V * 0.25);
  else thump(k, t + 0.22, V * 0.7);
}

/** Impacto cuando un movimiento golpea; más fuerte si baja mucha vida. */
export function hitSound(pct: number) {
  const k = audioKit();
  if (!k) return;
  const t = k.ctx.currentTime + 0.01;
  const power = Math.min(1, 0.45 + pct / 70);
  thump(k, t, V * power, 50, 150 + pct, 0.15 + power * 0.15);
  if (pct > 35) sweep(k, t, 0.25, V * 0.4, "lowpass", 2000, 200);
}
export { sfx };
