// Poke KBT · public/sw.js — service worker.
// Reglas:
//  · NUNCA guarda /api/, /admin ni /acceso (datos privados y sesiones siempre frescos).
//  · Archivos de la web (/_next/static, iconos): se guardan para siempre (llevan huella en el nombre).
//  · Sprites e ilustraciones de Pokémon (GitHub): se sirven guardados y se refrescan por detrás; como mucho 600.
//  · Páginas: siempre de la red (no se guardan, tienen datos de miembros); sin conexión, la página "Sin conexión".
const VERSION = "pk-v1";
const STATIC = `${VERSION}-static`;
const SPRITES = `${VERSION}-sprites`;
const OFFLINE = "/offline.html";
const MAX_SPRITES = 600;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll([OFFLINE, "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Sprites de Pokémon desde GitHub
  if (url.hostname === "raw.githubusercontent.com" && url.pathname.includes("/PokeAPI/sprites/")) {
    event.respondWith((async () => {
      const cache = await caches.open(SPRITES);
      const hit = await cache.match(req);
      const net = fetch(req).then((res) => {
        if (res.ok || res.type === "opaque") cache.put(req, res.clone()).then(() => trim(SPRITES, MAX_SPRITES));
        return res;
      }).catch(() => hit);
      return hit || net;
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (p.startsWith("/api/") || p.startsWith("/admin") || p.startsWith("/acceso") || p === "/sw.js") return;

  // Archivos con huella: guardados para siempre
  if (p.startsWith("/_next/static/") || p.startsWith("/icons/")) {
    event.respondWith(caches.open(STATIC).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    }));
    return;
  }

  // Páginas: siempre de la red; sin conexión, "Sin conexión"
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
  }
});
