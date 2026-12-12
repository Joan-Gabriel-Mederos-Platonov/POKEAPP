// Poke KBT · src/lib/client-api.ts
// Llamadas del navegador a las rutas /api de la web.
export type ApiResult = { ok: boolean; error?: string; message?: string; [k: string]: unknown };

export async function memberApi(action: string, data: Record<string, unknown> = {}): Promise<ApiResult> {
  try {
    const res = await fetch("/api/member", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return (await res.json()) as ApiResult;
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo." };
  }
}

export const ADMIN_KEY = "pk_admin";
export async function adminApi(action: string, data: Record<string, unknown> = {}, password?: string): Promise<ApiResult & { status: number }> {
  const pw = password ?? (typeof window !== "undefined" ? sessionStorage.getItem(ADMIN_KEY) ?? "" : "");
  try {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": pw },
      body: JSON.stringify({ action, ...data }),
    });
    return { ...((await res.json()) as ApiResult), status: res.status };
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo.", status: 0 };
  }
}

export async function nuzApi<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}): Promise<ApiResult & Partial<T>> {
  try {
    const res = await fetch("/api/nuzlocke", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return (await res.json()) as ApiResult & Partial<T>;
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo." } as ApiResult & Partial<T>;
  }
}

export async function teamsApi<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}): Promise<ApiResult & Partial<T>> {
  try {
    const res = await fetch("/api/teams", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return (await res.json()) as ApiResult & Partial<T>;
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo." } as ApiResult & Partial<T>;
  }
}

export async function battlesApi<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}): Promise<ApiResult & Partial<T>> {
  try {
    const res = await fetch("/api/battles", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return (await res.json()) as ApiResult & Partial<T>;
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo." } as ApiResult & Partial<T>;
  }
}

export async function gamesApi<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}): Promise<ApiResult & Partial<T>> {
  try {
    const res = await fetch("/api/games", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return (await res.json()) as ApiResult & Partial<T>;
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo." } as ApiResult & Partial<T>;
  }
}

export async function dexApi<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}): Promise<ApiResult & Partial<T>> {
  try {
    const res = await fetch("/api/dex", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return (await res.json()) as ApiResult & Partial<T>;
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo." } as ApiResult & Partial<T>;
  }
}

export async function sharedApi<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}): Promise<ApiResult & Partial<T>> {
  try {
    const res = await fetch("/api/teams/shared", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return (await res.json()) as ApiResult & Partial<T>;
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo." } as ApiResult & Partial<T>;
  }
}

export async function calendarApi<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}): Promise<ApiResult & Partial<T>> {
  try {
    const res = await fetch("/api/calendar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return (await res.json()) as ApiResult & Partial<T>;
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo." } as ApiResult & Partial<T>;
  }
}

export async function tournamentsApi<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}): Promise<ApiResult & Partial<T>> {
  try {
    const res = await fetch("/api/torneos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...data }) });
    return (await res.json()) as ApiResult & Partial<T>;
  } catch {
    return { ok: false, error: "No hay conexión. Inténtalo de nuevo." } as ApiResult & Partial<T>;
  }
}
