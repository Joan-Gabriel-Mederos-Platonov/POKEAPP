// Poke KBT · src/lib/events.ts
// Calendario del grupo: tipos de evento y conversión de hora. Las horas se escriben y se muestran en
// la hora de Canarias (Atlantic/Canary); en la base se guardan en UTC.
export const EVENT_TZ = "Atlantic/Canary";
export const EVENT_KINDS = [
  { id: "quedada", name: "Quedada", icon: "🎮" },
  { id: "torneo", name: "Torneo", icon: "🏆" },
  { id: "reto", name: "Reto", icon: "⚔️" },
] as const;
export type EventKind = (typeof EVENT_KINDS)[number]["id"];
export const kindOf = (id: string) => EVENT_KINDS.find((k) => k.id === id) ?? EVENT_KINDS[0];
export const EVENT_LIMITS = { title: 80, description: 500, perMember: 30 };

export type EventRow = {
  id: string; kind: string; title: string; description: string; starts_at: string;
  creator: string; mine: boolean; going: string[]; notGoing: number; myGoing: boolean | null;
};

/** «2026-12-24» + «20:30» (hora de Canarias) → fecha UTC. null si no es válida. */
export function canaryToDate(date: string, time: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date), t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!m || !t) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +t[1], +t[2]);
  if (Number.isNaN(guess)) return null;
  // Desfase de Canarias en ese instante (0 o +1 h según horario de verano).
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: EVENT_TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess));
  const g = (k: string) => Number(parts.find((p) => p.type === k)?.value);
  const local = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"));
  const d = new Date(guess - (local - guess));
  // Rechaza fechas que el calendario "desborda" (30 de febrero…).
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDate() === +m[3] ? d : null;
}

/** Partes de una fecha en hora de Canarias, para rellenar el formulario. */
export function canaryParts(iso: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: EVENT_TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(iso));
  const g = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour")}:${g("minute")}` };
}

export const fmtEvent = (iso: string) =>
  new Date(iso).toLocaleString("es-ES", { timeZone: EVENT_TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const dayKey = (iso: string) => canaryParts(iso).date;
