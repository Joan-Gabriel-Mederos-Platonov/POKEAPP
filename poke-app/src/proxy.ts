// Poke KBT · src/proxy.ts
// Puerta de la web privada: sin una cookie de sesión válida solo se ve /acceso.
// Aquí solo se comprueba la firma y la caducidad (rápido, sin base de datos);
// cada página comprueba después en el servidor que la persona sigue siendo miembro.
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, readSessionToken } from "@/lib/security";

// /admin tiene su propia contraseña y /api comprueba permisos en cada ruta
const PUBLIC = ["/acceso", "/admin", "/api/"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : p + "/"))) return NextResponse.next();

  let valid = false;
  try {
    valid = readSessionToken(request.cookies.get(SESSION_COOKIE)?.value) !== null;
  } catch {
    valid = false; // falta MEMBER_SECRET: la pantalla de acceso lo explica
  }
  if (valid) return NextResponse.next();

  const url = new URL("/acceso", request.url);
  if (pathname !== "/") url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg|jpeg|svg|webp|gif|ico)$).*)"],
};
