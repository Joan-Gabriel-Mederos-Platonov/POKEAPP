"use client";
// Poke KBT · src/app/combate/BattleStage.tsx
// El campo de combate al estilo Showdown: fondo, sprites animados y las animaciones de cada movimiento
// (adaptadas del cliente de Pokémon Showdown, ver src/lib/battle/sd/). Se dibuja en un marco de 640×360
// como el de Showdown y se escala al ancho disponible.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { BState, Side } from "@/lib/battle/protocol";
import type { Fx } from "@/lib/battle/fx";
import type { FxRunner } from "@/lib/battle/playback";
import $ from "jquery";
import { SD } from "@/lib/teams";
import { backSpriteUrl, battleSpriteUrl, spriteUrl } from "@/lib/pokemon";
import type { BattleScene, PokemonSprite, SpriteData } from "@/lib/battle/sd/scene";

// Colores de las pantallas de campo (como en Showdown)
const SCREEN_STYLE: Record<string, string> = {
  auroraveil: "background:#88EEFF;border:1px solid #55BBCC",
  reflect: "background:#EEEEEE;border:1px solid #888",
  lightscreen: "background:#CCCC00;border:1px solid #AA0",
  safeguard: "background:#DD88DD;border:1px solid #A6A",
  mist: "background:#AACCFF;border:1px solid #57C",
};
const SCREEN_Z: Record<string, number> = { auroraveil: -14, reflect: -17, lightscreen: -20, safeguard: -23, mist: -27 };
// Trampas del suelo: imagen, posición (x, y respecto al lado) y escala, igual que en Showdown
const HAZARD_PIECES: Record<string, { img: string; x: number; y: number; scale: number; opacity: number }[]> = {
  stealthrock: [{ img: "rock1.png", x: 40, y: -10, scale: 0.3, opacity: 0.95 }, { img: "rock2.png", x: 20, y: -40, scale: 0.3, opacity: 0.95 }, { img: "rock1.png", x: -30, y: -20, scale: 0.3, opacity: 0.95 }, { img: "rock2.png", x: -10, y: -30, scale: 0.3, opacity: 0.95 }],
  spikes: [{ img: "caltrop.png", x: 25, y: -40, scale: 0.4, opacity: 1 }, { img: "caltrop.png", x: -30, y: -45, scale: 0.4, opacity: 1 }, { img: "caltrop.png", x: -50, y: -40, scale: 0.4, opacity: 1 }],
  toxicspikes: [{ img: "poisoncaltrop.png", x: -5, y: -40, scale: 0.4, opacity: 1 }, { img: "poisoncaltrop.png", x: 15, y: -35, scale: 0.4, opacity: 1 }],
  stickyweb: [{ img: "web.png", x: -15, y: -35, scale: 0.8, opacity: 0.6 }],
  gmaxsteelsurge: [{ img: "greenmetal1.png", x: 30, y: -20, scale: 0.8, opacity: 0.8 }, { img: "greenmetal2.png", x: -35, y: -15, scale: 0.8, opacity: 0.8 }],
};
const STATUS_TINT: Record<string, string> = { brn: "sepia(1) saturate(4) hue-rotate(-30deg) brightness(.95)", psn: "sepia(1) saturate(3) hue-rotate(235deg) brightness(.9)", tox: "sepia(1) saturate(3) hue-rotate(235deg) brightness(.9)", par: "sepia(1) saturate(5) hue-rotate(5deg) brightness(1.1)", slp: "grayscale(.7) brightness(.7)", frz: "sepia(1) saturate(3) hue-rotate(150deg) brightness(1.15)" };

type SdModule = typeof import("@/lib/battle/sd/scene") & { moves: typeof import("@/lib/battle/sd/moves").BattleMoveAnims; fallbackAnim: typeof import("@/lib/battle/sd/fallback").fallbackAnim };
let sdPromise: Promise<SdModule> | null = null;
const loadSd = () => (sdPromise ??= Promise.all([import("@/lib/battle/sd/scene"), import("@/lib/battle/sd/moves"), import("@/lib/battle/sd/fallback")]).then(([s, m, f]) => ({ ...s, moves: m.BattleMoveAnims, fallbackAnim: f.fallbackAnim })));

// Tamaño de cada sprite (se mide al cargarlo); primero el animado y, si no hay, el normal
const spriteCache = new Map<string, Promise<SpriteData>>();
function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}
function spriteData(dexId: number, back: boolean): Promise<SpriteData> {
  const key = `${dexId}-${back}`;
  let p = spriteCache.get(key);
  if (!p) {
    const tries = [battleSpriteUrl(dexId, back), ...(back ? [backSpriteUrl(dexId)] : []), spriteUrl(dexId)];
    p = (async () => {
      for (const url of tries) {
        try {
          const img = await loadImage(url);
          const w = img.naturalWidth || 96, h = img.naturalHeight || 96;
          // y: para que los pies queden siempre a la misma altura, como en Showdown con marcos de 96 px
          return { url, w, h, y: url.endsWith(".gif") ? 34 - h / 2 : 0, pixelated: true };
        } catch { /* siguiente */ }
      }
      return { url: "", w: 0, h: 0 };
    })();
    spriteCache.set(key, p);
  }
  return p;
}

const $div = (html: string) => $(html);
const $img = (url: string) => $(`<img src="${url}" alt="" />`);
const STATUS_TEXT: Record<string, string> = { brn: "Quemado", psn: "Envenenado", tox: "Gravemente envenenado", par: "Paralizado", slp: "Dormido", frz: "Congelado" };
const activeMon = (state: BState, side: Side, pos = 0) => {
  const k = state.slots[side][pos];
  return k ? state.mons[side][k] : null;
};
/** Dónde se coloca cada Pokémon en el campo: solo en dobles se separan a izquierda y derecha. */
const slotX = (side: Side, pos: number, doubles: boolean) => (!doubles ? 0 : (side === "p1" ? [-45, 55] : [65, -45])[pos] ?? 0);
const keyOf = (side: Side, pos: number) => `${side}${pos}`;

export default function BattleStage({ state, runner, backdrop, busy = false, children }: {
  state: BState; runner?: FxRunner; backdrop: string; busy?: boolean; children?: React.ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const sd = useRef<SdModule | null>(null);
  const scene = useRef<BattleScene | null>(null);
  const sprites = useRef<Record<string, { key: string; sprite: PokemonSprite } | null>>({});
  const missed = useRef<Record<Side, PokemonSprite> | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [ready, setReady] = useState(false);

  // Escalar el marco de 640×360 al ancho del panel
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 640));
    ro.observe(el);
    setScale(el.clientWidth / 640);
    return () => ro.disconnect();
  }, []);

  // Cargar el motor de animaciones y montar la escena
  useEffect(() => {
    let alive = true;
    loadSd().then((mod) => {
      if (!alive || !frameRef.current) return;
      sd.current = mod;
      const sc = new mod.BattleScene(frameRef.current);
      scene.current = sc;
      missed.current = {
        p1: Object.assign(new mod.PokemonSprite(null, { x: 100, y: 0, z: 0, opacity: 0 }, sc, false), { isMissedPokemon: true }),
        p2: Object.assign(new mod.PokemonSprite(null, { x: -100, y: 0, z: 200, opacity: 0 }, sc, true), { isMissedPokemon: true }),
      };
      setReady(true);
    }).catch((e) => console.error(e));
    return () => {
      alive = false;
      scene.current?.destroy();
      scene.current = null;
      sprites.current = {};
    };
  }, []);

  useEffect(() => { scene.current?.setBackdrop(`/fx/${backdrop}`); }, [backdrop, ready]);

  // Crear el sprite de un lado (sin colocarlo aún)
  const makeSprite = async (side: Side, pos: number, st: BState) => {
    const mod = sd.current, sc = scene.current;
    const m = activeMon(st, side, pos);
    const sk = keyOf(side, pos);
    if (!mod || !sc || !m || m.fainted) return null;
    const key = `${m.key}:${m.dexId}`;
    const cur = sprites.current[sk];
    if (cur?.key === key) return cur;
    const data = await spriteData(m.dexId || 0, side === "p1");
    if (scene.current !== sc) return null;
    const again = sprites.current[sk];
    if (again?.key === key) return again;
    again?.sprite.destroy();
    const sprite = new mod.PokemonSprite(data, { x: slotX(side, pos, st.doubles), y: 0, z: side === "p1" ? 0 : 200, opacity: 0 }, sc, side === "p2");
    sc.$sprites[side === "p1" ? 0 : 1].append(sprite.$el);
    const rec = { key, sprite };
    sprites.current[sk] = rec;
    return rec;
  };

  // Mantener los sprites al día cuando el estado cambia sin animación (al recargar, pestaña oculta…)
  useEffect(() => {
    if (!ready || busy) return;
    for (const side of ["p1", "p2"] as Side[]) for (let pos = 0; pos < state.slots[side].length; pos++) {
      const m = activeMon(state, side, pos);
      const sk = keyOf(side, pos);
      const cur = sprites.current[sk];
      if (!m || m.fainted) {
        // El que se ha debilitado ya se quitó con su animación; si no, se quita aquí
        if (cur && (!m || cur.key.startsWith(`${m.key}:`)) && !cur.sprite.$el.is(":animated")) { cur.sprite.destroy(); sprites.current[sk] = null; }
        continue;
      }
      if (cur?.key === `${m.key}:${m.dexId}`) continue;
      makeSprite(side, pos, state).then((rec) => { if (rec && !rec.sprite.$el.is(":animated") && rec.sprite.$el.css("display") === "none") rec.sprite.place(); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, ready, busy]);

  // Trampas y pantallas que se quedan en el campo (Trampa Rocas, Púas, Reflejo…)
  const field = useRef<Record<string, unknown[]>>({});
  useEffect(() => {
    const sc = scene.current, mod = sd.current;
    if (!ready || !sc || !mod) return;
    const want = new Set<string>();
    for (const side of ["p1", "p2"] as Side[]) for (const id of state.hazards[side]) want.add(`${side}:${id}`);
    for (const key of Object.keys(field.current)) {
      if (!want.has(key)) { (field.current[key] as { remove(): void }[]).forEach((e) => e.remove()); delete field.current[key]; }
    }
    for (const key of want) {
      if (field.current[key]) continue;
      const [side, id] = key.split(":") as [Side, string];
      const far = side === "p2", z = far ? 200 : 0, k = far ? 1 : -1;
      const els: { remove(): void }[] = [];
      const add = (data: SpriteData, pos: { x: number; y: number; z: number; scale?: number; xscale?: number; yscale?: number; opacity: number }) => {
        const el = (SCREEN_STYLE[id] ? $div(data.rawHTML!) : $img(data.url!));
        el.css({ display: "block", position: "absolute", pointerEvents: "none", ...sc.pos(pos, data) });
        sc.$sprites[far ? 1 : 0].append(el);
        els.push(el);
        return el;
      };
      if (SCREEN_STYLE[id]) add({ rawHTML: `<div style="${SCREEN_STYLE[id]};display:none;position:absolute"></div>`, w: 100, h: 50 }, { x: 0, y: 0, z: z + k * SCREEN_Z[id], opacity: 0.35 });
      else for (const pc of HAZARD_PIECES[id] ?? []) { const fxd = mod.BattleEffects[pc.img.replace(".png", "")]; if (fxd) add(fxd, { x: far ? -pc.x : pc.x, y: pc.y, z, scale: pc.scale, opacity: pc.opacity }); }
      field.current[key] = els;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.hazards, ready]);

  // Estado alterado: el Pokémon se ve teñido (quemado, envenenado…)
  useEffect(() => {
    if (!ready) return;
    for (const side of ["p1", "p2"] as Side[]) for (let pos = 0; pos < state.slots[side].length; pos++) {
      const m = activeMon(state, side, pos), rec = sprites.current[keyOf(side, pos)];
      if (rec) rec.sprite.$el.css("filter", m?.status ? STATUS_TINT[m.status] ?? "" : "");
    }
  }, [state, ready, busy]);

  // Las animaciones de cada línea del combate
  useEffect(() => {
    if (!runner) return;
    runner.current = (fx: Fx, st: BState) => {
      const mod = sd.current, sc = scene.current;
      if (!mod || !sc) return;
      const spr = (side: Side, pos: number) => sprites.current[keyOf(side, pos)]?.sprite ?? null;
      const target = (side: Side, pos: number) => spr(side, pos) ?? missed.current![side];
      switch (fx.kind) {
        case "switch": {
          return (async () => {
            const sk = keyOf(fx.side, fx.pos);
            const old = sprites.current[sk];
            const m = activeMon(st, fx.side, fx.pos);
            if (old && m && old.key === `${m.key}:${m.dexId}`) return; // ya está
            if (old) {
              sc.startAnimations();
              old.sprite.animUnsummon();
              await sc.finishAnimations();
              old.sprite.destroy();
              if (sprites.current[sk] === old) sprites.current[sk] = null;
            }
            const rec = await makeSprite(fx.side, fx.pos, st);
            if (!rec || scene.current !== sc) return;
            sc.startAnimations();
            rec.sprite.animSummon();
            await sc.finishAnimations();
          })();
        }
        case "move": {
          const attacker = spr(fx.from, fx.fromPos);
          if (!attacker) return;
          const defender = fx.miss ? missed.current![fx.to] : target(fx.to, fx.toPos);
          sc.startAnimations();
          const known = mod.moves[fx.move];
          try {
            if (known) known.anim(sc, [attacker, defender]);
            else { const row = SD.moves[fx.move]; mod.fallbackAnim(sc, [attacker, defender], row?.[2] ?? "normal", row?.[3] ?? "fisico", fx.from === fx.to && fx.fromPos === fx.toPos); }
          } catch (e) { console.error(e); }
          return sc.finishAnimations();
        }
        case "prepare": {
          const attacker = spr(fx.from, fx.fromPos);
          const prep = mod.moves[fx.move]?.prepareAnim;
          if (!attacker || !prep) return;
          sc.startAnimations();
          try { prep(sc, [attacker, target(fx.to, fx.toPos)]); } catch (e) { console.error(e); }
          return sc.finishAnimations();
        }
        case "hit": case "heal": {
          const s = spr(fx.side, fx.pos);
          if (!s) return;
          sc.startAnimations();
          const e = fx.effect;
          try {
            if (fx.kind === "hit") {
              if (e === "brn") mod.BattleStatusAnims.brn.anim(sc, [s]);
              else if (e === "psn" || e === "tox") mod.BattleStatusAnims.psn.anim(sc, [s]);
              else if (e === "curse" || e === "baddreams") mod.BattleStatusAnims.cursed.anim(sc, [s]);
              else if (e === "confusion") mod.BattleStatusAnims.confusedselfhit.anim(sc, [s]);
              else if (e === "leechseed" && fx.from && spr(fx.from, fx.fromPos ?? 0)) mod.BattleOtherAnims.leech.anim(sc, [spr(fx.from, fx.fromPos ?? 0)!, s]);
              else if (e === "bind" || e === "wrap") mod.BattleOtherAnims.bound.anim(sc, [s]);
            } else mod.BattleOtherAnims.heal.anim(sc, [s]);
          } catch (err) { console.error(err); }
          if (fx.pct > 0) sc.resultAnim(s, `${fx.kind === "hit" ? "−" : "+"}${fx.pct} %`, fx.kind === "hit" ? "bad" : "good");
          return sc.finishAnimations();
        }
        case "faint": {
          const sk = keyOf(fx.side, fx.pos);
          const rec = sprites.current[sk];
          if (!rec) return;
          sc.startAnimations();
          rec.sprite.animFaint();
          return sc.finishAnimations().then(() => {
            if (sprites.current[sk] === rec) { rec.sprite.destroy(); sprites.current[sk] = null; }
          });
        }
        case "status": {
          const s = spr(fx.side, fx.pos);
          if (!s) return;
          sc.startAnimations();
          const a = { brn: "brn", psn: "psn", tox: "psn", par: "par", frz: "frz" }[fx.status];
          try { if (a) mod.BattleStatusAnims[a].anim(sc, [s]); } catch (err) { console.error(err); }
          sc.resultAnim(s, STATUS_TEXT[fx.status] ?? fx.status, fx.status);
          return sc.finishAnimations();
        }
        case "cant": {
          const s = spr(fx.side, fx.pos);
          if (!s) return;
          const a = fx.reason === "recharge" ? mod.BattleOtherAnims.selfstatus : mod.BattleStatusAnims[fx.reason];
          if (!a) return;
          sc.startAnimations();
          try { a.anim(sc, [s]); } catch (err) { console.error(err); }
          return sc.finishAnimations();
        }
        default: return;
      }
    };
    return () => { runner.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runner]);

  return (
    <div className="sd-stage" ref={wrapRef}>
      <div className="sd-frame" ref={frameRef} style={{ transform: `scale(${scale})` }} />
      {children}
    </div>
  );
}
