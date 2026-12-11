// Poke KBT · src/app/api/cron/avisos/route.ts
// Revisión de salud y avisos a Discord. La llama cron-job.org cada 30 minutos con la clave CRON_SECRET.
// Responde siempre 200 a una llamada con la clave correcta (aunque falle) para que cron-job.org no la desactive.
import { NextResponse } from "next/server";
import { isCron } from "@/lib/auth";
import { runAlerts } from "@/lib/alerts";
import { recordError } from "@/lib/health";

export const dynamic = "force-dynamic";

async function run(req: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ ok: false, error: "Falta CRON_SECRET en Vercel." }, { status: 500 });
  if (!isCron(req)) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
  try {
    return NextResponse.json({ ok: true, ...(await runAlerts()) });
  } catch (e) {
    console.error("[cron/avisos]", e);
    await recordError("cron/avisos", e);
    return NextResponse.json({ ok: false, error: "Error del servidor." });
  }
}

export const GET = run;
export const POST = run;
