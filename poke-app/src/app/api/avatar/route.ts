// Poke KBT · src/app/api/avatar/route.ts
// Sirve las fotos de perfil: /api/avatar?id=X&v=VERSION (&s=1 = pequeña).
// Comprueba permisos y deja que el navegador la guarde un año (la versión cambia si cambia la foto).
import { recordError } from "@/lib/health";
import { db } from "@/lib/supabase";
import { canSeeData } from "@/lib/flags";
import { loadLarge, parseImage, LARGE_MAX } from "@/lib/avatar";

export const dynamic = "force-dynamic";

const notFound = () => new Response("No encontrada", { status: 404 });

export async function GET(req: Request) {
  try {
    const { access } = await canSeeData(req.headers.get("cookie"));
    if (access !== "ok") return new Response("Sin permiso", { status: 403 });
    const url = new URL(req.url);
    const id = url.searchParams.get("id") ?? "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();

    const { data } = await db().from("members").select("avatar, avatar_v").eq("id", id).maybeSingle();
    if (!data?.avatar_v) return notFound();

    let img: { type: string; bytes: Buffer } | null = null;
    if (url.searchParams.get("s") !== "1") img = await loadLarge(id);
    if (!img) img = parseImage(data.avatar, LARGE_MAX); // si no hay grande, la pequeña
    if (!img) return notFound();

    return new Response(new Uint8Array(img.bytes), {
      headers: {
        "content-type": img.type,
        "cache-control": "private, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (e) {
    console.error(e);
    await recordError("fotos de perfil", e);
    return new Response("Error del servidor.", { status: 500 });
  }
}
