// Poke KBT · src/app/api/cron/copia/route.ts
// Copia de seguridad automática. cron-job.org: lunes a las 04:00 (Europe/Madrid).
//   https://TU-WEB.vercel.app/api/cron/copia   con la cabecera  Authorization: Bearer <CRON_SECRET>
import { cronRoute } from "@/lib/cron";
import { makeBackup } from "@/lib/backup";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const handler = cronRoute("copia", async () => {
  const info = await makeBackup();
  return { summary: `${info.rows} filas, ${(info.bytes / 1024).toFixed(1)} KB`, name: info.name };
});

export const GET = handler;
export const POST = handler;
