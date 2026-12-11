// Poke KBT · src/lib/reload-once.ts
// Si la web se actualizó mientras la tenías abierta, los archivos viejos ya no existen y la página falla.
// En ese caso recargamos UNA vez (con una marca en sessionStorage para no entrar en bucle).
const KEY = "pk_reloaded_at";

export function isStaleBuildError(error: unknown) {
  const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /ChunkLoadError|Loading chunk|Loading CSS chunk|dynamically imported module|Failed to find Server Action|deployment/i.test(msg);
}

/** Devuelve true si va a recargar. */
export function reloadOnce(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 60_000) return false; // ya recargamos hace menos de un minuto
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
