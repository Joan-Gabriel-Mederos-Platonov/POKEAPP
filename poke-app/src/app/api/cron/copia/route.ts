// Poke KBT · src/app/api/cron/copia/route.ts
// Copia de seguridad automática. La llama cron-job.org (lunes 04:00) con la clave CRON_SECRET:
//   https://TU-WEB.vercel.app/api/cron/copia?key=...   o la cabecera  Authorization: Bearer ...
// Responde siempre 200 a una llamada con la clave correcta (aunque falle) para que cron-job.org no la desactive.
import { NextResponse } from "next/server";
import { isCron } from "@/lib/auth";
import { makeBackup } from "@/lib/backup";
import { recordError } from "@/lib/health";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function run(req: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ ok: false, error: "Falta CRON_SECRET en Vercel." }, { status: 500 });
  if (!isCron(req)) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
  try {
    const info = await makeBackup();
    return NextResponse.json({ ok: true, name: info.name, rows: info.rows, bytes: info.bytes });
  } catch (e) {
    console.error("[cron/copia]", e);
    await recordError("cron/copia", e);
    return NextResponse.json({ ok: false, error: "Error del servidor." });
  }
}

export const GET = run;
export const POST = run;
