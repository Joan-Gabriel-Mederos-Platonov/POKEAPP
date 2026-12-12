// Poke KBT · src/lib/ttl-cache.ts
// Caché en memoria con caducidad corta para datos que se repiten en cada visita (portada, ranking, favoritos).
// Es por instancia del servidor: si hay varias, cada una guarda la suya; como mucho se ve un dato "viejo" unos segundos.
// Si la carga falla no se guarda nada y se reintenta en la siguiente visita. Varias visitas a la vez comparten una sola carga.
type Entry<T> = { at: number; value?: T; pending?: Promise<T> };
const store = new Map<string, Entry<unknown>>();

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const e = store.get(key) as Entry<T> | undefined;
  if (e) {
    if (e.pending) return e.pending;
    if (Date.now() - e.at < ttlMs) return e.value as T;
  }
  const pending = load().then(
    (value) => { store.set(key, { at: Date.now(), value }); return value; },
    (err) => { store.delete(key); throw err; },
  );
  store.set(key, { at: e?.at ?? 0, value: e?.value, pending });
  return pending;
}

export const dropCached = (prefix: string) => { for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k); };
