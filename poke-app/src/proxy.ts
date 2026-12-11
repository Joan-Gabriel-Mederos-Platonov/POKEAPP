// Poke KBT · src/proxy.ts
// Puerta de la web. Decide con canSeeData():
//   - Mantenimiento: todos ven la pantalla "En mantenimiento" (menos el administrador).
//   - Solo miembros: sin sesión válida se va a /acceso.
// /admin tiene su propia contraseña y /api comprueba permisos en cada ruta.
import { NextResponse, type NextRequest } from "next/server";
import { canSeeData } from "@/lib/flags";

const ALWAYS_OPEN = ["/admin", "/api/", "/mantenimiento"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (ALWAYS_OPEN.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : p + "/"))) return NextResponse.next();

  const { access } = await canSeeData(request.headers.get("cookie"));
  if (access === "maintenance") return NextResponse.rewrite(new URL("/mantenimiento", request.url));
  if (pathname === "/acceso" || access === "ok") return NextResponse.next();

  const url = new URL("/acceso", request.url);
  if (pathname !== "/") url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|sw.js|offline.html|manifest.webmanifest|icons/|.*\\.(?:png|jpg|jpeg|svg|webp|gif|ico)$).*)"],
};
