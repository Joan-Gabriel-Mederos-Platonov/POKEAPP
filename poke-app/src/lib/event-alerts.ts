// Poke KBT · src/lib/event-alerts.ts
// Aviso por Discord de los eventos del calendario que empiezan en la próxima hora.
// Lo llama el cron /api/cron/avisos (cada 30 min), así que cada evento se avisa una sola vez.
import "server-only";
import { db, isMissingTable } from "./supabase";
import { sendDiscord } from "./alerts";
import { fmtEvent, kindOf } from "./events";

const AHEAD_MS = 60 * 60_000;

export async function runEventReminders(): Promise<{ events: number; sent: boolean }> {
  const now = Date.now();
  const { data, error } = await db().from("events").select("id,kind,title,description,starts_at")
    .eq("reminded", false).gte("starts_at", new Date(now - 10 * 60_000).toISOString()).lte("starts_at", new Date(now + AHEAD_MS).toISOString()).order("starts_at");
  if (error) { if (isMissingTable(error)) return { events: 0, sent: false }; throw error; }
  const evs = data ?? [];
  if (!evs.length) return { events: 0, sent: false };
  const ids = evs.map((e) => e.id as string);
  const { data: rs } = await db().from("event_rsvps").select("event_id,going,members(display_name)").in("event_id", ids).eq("going", true);
  const names = new Map<string, string[]>();
  for (const r of (rs ?? []) as unknown as { event_id: string; members: { display_name: string } | { display_name: string }[] | null }[]) {
    const m = Array.isArray(r.members) ? r.members[0] : r.members;
    if (m) names.set(r.event_id, [...(names.get(r.event_id) ?? []), m.display_name]);
  }
  const lines = evs.map((e) => {
    const who = names.get(e.id as string) ?? [];
    return `${kindOf(e.kind as string).icon} **${e.title}** · ${fmtEvent(e.starts_at as string)} (hora de Canarias)${who.length ? `\n   Van: ${who.join(", ")}` : ""}${e.description ? `\n   ${(e.description as string).slice(0, 200)}` : ""}`;
  });
  const sent = await sendDiscord(`**Poke KBT · calendario** — empieza pronto:\n${lines.join("\n")}`);
  // Si Discord no está configurado o falla, no se marca: se reintenta en la siguiente vuelta (mientras siga en la ventana).
  if (sent) await db().from("events").update({ reminded: true }).in("id", ids);
  return { events: evs.length, sent };
}
