// Poke KBT · src/lib/battle/sd/fallback.ts
// Animación de respaldo para los movimientos que el cliente de Showdown no anima de forma propia:
// un proyectil del color del tipo (especial), un golpe de contacto con destello (físico) o un aura (estado).
import type { BattleScene, PokemonSprite } from "./scene";
import { BattleOtherAnims } from "./scene";

const PROJECTILE: Record<string, string> = {
  fire: "fireball", water: "waterwisp", electric: "electroball", grass: "energyball", ice: "iceball", psychic: "mistball", poison: "purplewisp",
  ghost: "shadowball", dark: "blackwisp", rock: "rocks", ground: "mudwisp", fighting: "fist", flying: "feather", bug: "wisp", normal: "wisp",
  dragon: "purplewisp", steel: "gear", fairy: "heart",
};

export function fallbackAnim(sc: BattleScene, [attacker, defender]: [PokemonSprite, PokemonSprite], type: string, cat: string, self: boolean) {
  const fx = PROJECTILE[type] ?? "wisp";
  if (cat === "estado") {
    if (self || attacker === defender) { BattleOtherAnims.selfstatus.anim(sc, [attacker]); sc.showEffect(fx, { x: attacker.x, y: attacker.y, z: attacker.z, scale: 1.4, opacity: 0.5, time: 0 }, { scale: 0.2, opacity: 0, time: 450 }, "decel", "fade"); return; }
    sc.showEffect(fx, { x: attacker.x, y: attacker.y, z: attacker.z, scale: 0.5, opacity: 0.9, time: 0 }, { x: defender.x, y: defender.y, z: defender.z, scale: 1, opacity: 0.4, time: 450 }, "linear", "fade");
    sc.showEffect(fx, { x: defender.x, y: defender.y, z: defender.z, scale: 0.4, opacity: 0.7, time: 420 }, { scale: 1.6, opacity: 0, time: 750 }, "decel");
    return;
  }
  if (cat === "fisico") {
    BattleOtherAnims.contactattack.anim(sc, [attacker, defender]);
    sc.showEffect(fx, { x: defender.x, y: defender.y, z: defender.z, scale: 0.5, opacity: 0.9, time: 430 }, { scale: 1.4, opacity: 0, time: 780 }, "decel");
    sc.showEffect("hitmark", { x: defender.x, y: defender.y, z: defender.z, scale: 0.6, opacity: 1, time: 440 }, { scale: 1.1, opacity: 0, time: 700 }, "linear");
    return;
  }
  for (let i = 0; i < 3; i++) {
    sc.showEffect(fx, { x: attacker.x, y: attacker.y, z: attacker.z, scale: 0.4, opacity: 0.9, time: i * 120 }, { x: defender.x, y: defender.y, z: defender.z, scale: 0.9, opacity: 0.6, time: 400 + i * 120 }, "linear", "fade");
  }
  sc.showEffect(fx, { x: defender.x, y: defender.y, z: defender.z, scale: 0.6, opacity: 0.9, time: 650 }, { scale: 1.8, opacity: 0, time: 1000 }, "decel");
  defender.delay(600);
  defender.anim({ x: defender.x + 8, time: 60 });
  defender.anim({ x: defender.x - 8, time: 60 });
  defender.anim({ x: defender.x, time: 60 });
}
