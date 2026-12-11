// Poke KBT · src/lib/alerts.ts
// Avisos a Discord. Cada problema se avisa UNA vez cuando aparece y otra cuando se arregla;
// si sigue igual, como mucho se recuerda una vez al día. El estado se guarda en meta.alerts.
import "server-only";
import { getHealth, WARN_AT, BACKUP_MAX_DAYS, type Health } from "./health";
import { getMeta, setMeta } from "./meta";

type AlertState = Record<string, { since: string; sent: string }>;
const REMIND_MS = 24 * 3600_000;
const ERROR_WINDOW_MS = 30 * 60_000;

const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`;
export const tz = () => process.env.APP_TZ || "Europe/Madrid";
export const fmtDate = (d: string | Date) => {
  try {
    return new Date(d).toLocaleString("es-ES", { timeZone: tz(), dateStyle: "short", timeStyle: "short" });
  } catch {
    return new Date(d).toISOString();
  }
};

/** Lista de problemas activos ahora mismo: clave → texto. */
export function problems(h: Health): Record<string, string> {
  const out: Record<string, string> = {};
  if (h.sqlMissing) out.sql = "Falta ejecutar `0005_salud.sql` en Supabase: no puedo medir el tamaño de la base.";
  if (h.db.bytes !== null && h.db.bytes > h.db.limit * WARN_AT) out.db = `La base de datos ocupa ${mb(h.db.bytes)} de 500 MB (más del 80 %).`;
  if (h.storage.bytes !== null && h.storage.bytes > h.storage.limit * WARN_AT) out.storage = `Storage ocupa ${mb(h.storage.bytes)} de 1 GB (más del 80 %).`;
  if (h.env.CRON_SECRET && (h.backupAgeDays === null || h.backupAgeDays > BACKUP_MAX_DAYS))
    out.backup = h.backupAgeDays === null ? "Todavía no hay ninguna copia de seguridad." : `La última copia de seguridad tiene ${Math.floor(h.backupAgeDays)} días.`;
  if (h.lastError && Date.now() - new Date(h.lastError.at).getTime() < ERROR_WINDOW_MS)
    out.error = `Error del servidor en ${h.lastError.where} (${fmtDate(h.lastError.at)}): ${h.lastError.message}${h.lastError.count > 1 ? ` · ×${h.lastError.count}` : ""}`;
  return out;
}

export async function sendDiscord(content: string): Promise<boolean> {
  const url = process.env.DISCORD_WEBHOOK_URL;
  const okUrl = /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(url ?? "")
    || (process.env.NODE_ENV !== "production" && /^http:\/\/127\.0\.0\.1:\d+\//.test(url ?? "")); // solo para pruebas en local
  if (!url || !okUrl) return false;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "Poke KBT", content: content.slice(0, 1900), allowed_mentions: { parse: [] } }),
  });
  return res.ok;
}

/** Revisa la salud y avisa por Discord de lo nuevo, lo que sigue (1 vez al día) y lo arreglado. */
export async function runAlerts() {
  const h = await getHealth();
  const now = new Date();
  const current = problems(h);
  const state = (await getMeta<AlertState>("alerts")) ?? {};
  const lines: string[] = [];
  const next: AlertState = {};

  for (const [key, text] of Object.entries(current)) {
    const prev = state[key];
    if (!prev) { lines.push(`🔴 ${text}`); next[key] = { since: now.toISOString(), sent: now.toISOString() }; }
    else if (now.getTime() - new Date(prev.sent).getTime() > REMIND_MS) { lines.push(`🟠 Sigue pasando: ${text}`); next[key] = { ...prev, sent: now.toISOString() }; }
    else next[key] = prev;
  }
  for (const key of Object.keys(state)) if (!current[key]) lines.push(`🟢 Arreglado: ${labels[key] ?? key}.`);

  let sent = false;
  if (lines.length) sent = await sendDiscord(`**Poke KBT · avisos** (${fmtDate(now)})\n${lines.join("\n")}`);
  // Si Discord no está configurado o falla, no marcamos nada como avisado: se reintentará la próxima vez.
  if (sent || !lines.length) await setMeta("alerts", next);
  return { problems: Object.keys(current), sent, lines: lines.length };
}

const labels: Record<string, string> = {
  sql: "el SQL de salud ya está",
  db: "la base de datos vuelve a estar por debajo del 80 %",
  storage: "Storage vuelve a estar por debajo del 80 %",
  backup: "hay una copia de seguridad reciente",
  error: "no hay errores del servidor en los últimos 30 minutos",
};
