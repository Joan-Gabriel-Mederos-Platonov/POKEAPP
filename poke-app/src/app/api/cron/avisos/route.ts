// Poke KBT · src/app/api/cron/avisos/route.ts
// Revisión de salud y avisos a Discord. cron-job.org: cada 30 minutos.
//   https://TU-WEB.vercel.app/api/cron/avisos   con la cabecera  Authorization: Bearer <CRON_SECRET>
import { cronRoute } from "@/lib/cron";
import { runAlerts } from "@/lib/alerts";
import { runEventReminders } from "@/lib/event-alerts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const handler = cronRoute("avisos", async () => {
  const r = await runAlerts();
  const ev = await runEventReminders().catch((e) => { console.error("[avisos/eventos]", e); return { events: 0, sent: false }; });
  const summary = r.problems.length ? `${r.problems.length} problema(s)${r.lines ? (r.sent ? ", avisado por Discord" : ", sin Discord") : ""}` : "Todo en orden";
  return { summary: ev.events ? `${summary} · ${ev.events} evento(s) próximos${ev.sent ? ", avisado" : ", sin Discord"}` : summary, ...r, eventReminders: ev };
});

export const GET = handler;
export const POST = handler;
