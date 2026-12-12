"use client";
// Poke KBT · src/app/combate/BattleStage.tsx
// El campo de combate al estilo Showdown: fondo, sprites animados y las animaciones de cada movimiento
// (adaptadas del cliente de Pokémon Showdown, ver src/lib/battle/sd/). Se dibuja en un marco de 640×360
// como el de Showdown y se escala al ancho disponible.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { BState, Side } from "@/lib/battle/protocol";
import type { Fx } from "@/lib/battle/fx";
import type { FxRunner } from "@/lib/battle/playback";
import { backSpriteUrl, battleSpriteUrl, spriteUrl } from "@/lib/pokemon";
import type { BattleScene, PokemonSprite, SpriteData } from "@/lib/battle/sd/scene";

type SdModule = typeof import("@/lib/battle/sd/scene") & { moves: typeof import("@/lib/battle/sd/moves").BattleMoveAnims };
let sdPromise: Promise<SdModule> | null = null;
const loadSd = () => (sdPromise ??= Promise.all([import("@/lib/battle/sd/scene"), import("@/lib/battle/sd/moves")]).then(([s, m]) => ({ ...s, moves: m.BattleMoveAnims })));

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

const STATUS_TEXT: Record<string, string> = { brn: "Quemado", psn: "Envenenado", tox: "Gravemente envenenado", par: "Paralizado", slp: "Dormido", frz: "Congelado" };
const activeMon = (state: BState, side: Side) => {
  const k = state.active[side];
  return k ? state.mons[side][k] : null;
};

export default function BattleStage({ state, runner, backdrop, busy = false, children }: {
  state: BState; runner?: FxRunner; backdrop: string; busy?: boolean; children?: React.ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const sd = useRef<SdModule | null>(null);
  const scene = useRef<BattleScene | null>(null);
  const sprites = useRef<Record<Side, { key: string; sprite: PokemonSprite } | null>>({ p1: null, p2: null });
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
      sprites.current = { p1: null, p2: null };
    };
  }, []);

  useEffect(() => { scene.current?.setBackdrop(`/fx/${backdrop}`); }, [backdrop, ready]);

  // Crear el sprite de un lado (sin colocarlo aún)
  const makeSprite = async (side: Side, st: BState) => {
    const mod = sd.current, sc = scene.current;
    const m = activeMon(st, side);
    if (!mod || !sc || !m || m.fainted) return null;
    const key = `${m.key}:${m.dexId}`;
    const cur = sprites.current[side];
    if (cur?.key === key) return cur;
    const data = await spriteData(m.dexId || 0, side === "p1");
    if (scene.current !== sc) return null;
    const again = sprites.current[side];
    if (again?.key === key) return again;
    again?.sprite.destroy();
    const sprite = new mod.PokemonSprite(data, { x: 0, y: 0, z: side === "p1" ? 0 : 200, opacity: 0 }, sc, side === "p2");
    sc.$sprites[side === "p1" ? 0 : 1].append(sprite.$el);
    const rec = { key, sprite };
    sprites.current[side] = rec;
    return rec;
  };

  // Mantener los sprites al día cuando el estado cambia sin animación (al recargar, pestaña oculta…)
  useEffect(() => {
    if (!ready || busy) return;
    for (const side of ["p1", "p2"] as Side[]) {
      const m = activeMon(state, side);
      const cur = sprites.current[side];
      if (!m || m.fainted) {
        // El que se ha debilitado ya se quitó con su animación; si no, se quita aquí
        if (cur && (!m || cur.key.startsWith(`${m.key}:`)) && !cur.sprite.$el.is(":animated")) { cur.sprite.destroy(); sprites.current[side] = null; }
        continue;
      }
      if (cur?.key === `${m.key}:${m.dexId}`) continue;
      makeSprite(side, state).then((rec) => { if (rec && !rec.sprite.$el.is(":animated") && rec.sprite.$el.css("display") === "none") rec.sprite.place(); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, ready, busy]);

  // Las animaciones de cada línea del combate
  useEffect(() => {
    if (!runner) return;
    runner.current = (fx: Fx, st: BState) => {
      const mod = sd.current, sc = scene.current;
      if (!mod || !sc) return;
      const spr = (side: Side) => sprites.current[side]?.sprite ?? null;
      const target = (side: Side) => spr(side) ?? missed.current![side];
      switch (fx.kind) {
        case "switch": {
          return (async () => {
            const old = sprites.current[fx.side];
            const m = activeMon(st, fx.side);
            if (old && m && old.key === `${m.key}:${m.dexId}`) return; // ya está
            if (old) {
              sc.startAnimations();
              old.sprite.animUnsummon();
              await sc.finishAnimations();
              old.sprite.destroy();
              if (sprites.current[fx.side] === old) sprites.current[fx.side] = null;
            }
            const rec = await makeSprite(fx.side, st);
            if (!rec || scene.current !== sc) return;
            sc.startAnimations();
            rec.sprite.animSummon();
            await sc.finishAnimations();
          })();
        }
        case "move": {
          const attacker = spr(fx.from);
          if (!attacker) return;
          const defender = fx.miss ? missed.current![fx.to] : target(fx.to);
          sc.startAnimations();
          const anim = mod.moves[fx.move] ?? mod.moves.tackle;
          try { anim.anim(sc, [attacker, defender]); } catch (e) { console.error(e); }
          return sc.finishAnimations();
        }
        case "prepare": {
          const attacker = spr(fx.from);
          const prep = mod.moves[fx.move]?.prepareAnim;
          if (!attacker || !prep) return;
          sc.startAnimations();
          try { prep(sc, [attacker, target(fx.to)]); } catch (e) { console.error(e); }
          return sc.finishAnimations();
        }
        case "hit": case "heal": {
          const s = spr(fx.side);
          if (!s) return;
          sc.startAnimations();
          const e = fx.effect;
          try {
            if (fx.kind === "hit") {
              if (e === "brn") mod.BattleStatusAnims.brn.anim(sc, [s]);
              else if (e === "psn" || e === "tox") mod.BattleStatusAnims.psn.anim(sc, [s]);
              else if (e === "curse" || e === "baddreams") mod.BattleStatusAnims.cursed.anim(sc, [s]);
              else if (e === "confusion") mod.BattleStatusAnims.confusedselfhit.anim(sc, [s]);
              else if (e === "leechseed" && fx.from && spr(fx.from)) mod.BattleOtherAnims.leech.anim(sc, [spr(fx.from)!, s]);
              else if (e === "bind" || e === "wrap") mod.BattleOtherAnims.bound.anim(sc, [s]);
            } else mod.BattleOtherAnims.heal.anim(sc, [s]);
          } catch (err) { console.error(err); }
          if (fx.pct > 0) sc.resultAnim(s, `${fx.kind === "hit" ? "−" : "+"}${fx.pct} %`, fx.kind === "hit" ? "bad" : "good");
          return sc.finishAnimations();
        }
        case "faint": {
          const rec = sprites.current[fx.side];
          if (!rec) return;
          sc.startAnimations();
          rec.sprite.animFaint();
          return sc.finishAnimations().then(() => {
            if (sprites.current[fx.side] === rec) { rec.sprite.destroy(); sprites.current[fx.side] = null; }
          });
        }
        case "status": {
          const s = spr(fx.side);
          if (!s) return;
          sc.startAnimations();
          const a = { brn: "brn", psn: "psn", tox: "psn", par: "par", frz: "frz" }[fx.status];
          try { if (a) mod.BattleStatusAnims[a].anim(sc, [s]); } catch (err) { console.error(err); }
          sc.resultAnim(s, STATUS_TEXT[fx.status] ?? fx.status, fx.status);
          return sc.finishAnimations();
        }
        case "cant": {
          const s = spr(fx.side);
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
