import type { Metadata } from "next";
import { JetBrains_Mono, Manrope, Sora } from "next/font/google";
import "./globals.css";
import { getViewer } from "@/lib/auth";
import Link from "next/link";
import Header from "@/components/Header";
import PwaSetup from "@/components/PwaSetup";
import Walker from "@/components/Walker";
import { db } from "@/lib/supabase";
import { cached } from "@/lib/ttl-cache";
import { INDEX } from "@/lib/pokedex-server";
import { THEME_AUTO, themeCss } from "@/lib/theme";
import { TYPES, type TypeId } from "@/lib/pokemon";

// Favoritos de los miembros para el Pokémon que pasea (si falla, simplemente no sale ninguno)
async function otherFavorites(): Promise<{ key: string; id: number; name: string }[]> {
  try {
    return await cached("favorites", 5 * 60_000, async () => {
    const { data, error } = await db().from("members").select("id, display_name, favorite_pokemon").not("favorite_pokemon", "is", null).limit(60);
    if (error) throw error;
    return (data ?? []).map((r: { id: string; display_name: string; favorite_pokemon: number }) => ({ key: r.id, id: r.favorite_pokemon, name: r.display_name }));
    });
  } catch { return []; }
}

const display = Sora({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display" });
const body = Manrope({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-body" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-mono" });

export const dynamic = "force-dynamic";

export const viewport = { themeColor: "#0c0b14" };

export const metadata: Metadata = {
  title: { default: "Poke KBT · Pokédex, combates y juegos Pokémon", template: "%s · Poke KBT" },
  description: "La web privada de Pokémon del equipo KBT: Pokédex de Kanto a Paldea, regiones, tipos, movimientos, teambuilder, combates con el motor de Showdown, salas de Nuzlocke y juegos semanales.",
  applicationName: "Poke KBT",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Poke KBT", statusBarStyle: "black-translucent" },
  // Favicon: la Poké Ball roja (SVG para navegadores modernos, .ico para los demás) e icono para iPhone
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/favicon.ico", sizes: "48x48" }],
    shortcut: "/favicon.ico",
    apple: "/icons/apple-touch-icon.png",
  },
};

// Aplica el tema guardado antes de pintar para evitar parpadeos
const themeScript = `try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { member, adminView, flags, access } = await getViewer();
  const favorites = access === "ok" && member ? await otherFavorites() : [];
  // Tema de color: tipo elegido, o el del favorito si el miembro eligió «auto»
  const themeType: TypeId | null = (() => {
    const t = member?.theme;
    if (!t) return null;
    const ok = (v: unknown): v is TypeId => TYPES.some((x) => x.id === v);
    if (t !== THEME_AUTO) return ok(t) ? t : null;
    const fav = member?.favorite_type ?? INDEX.find((p) => p.id === member?.favorite_pokemon)?.types[0];
    return ok(fav) ? fav : null;
  })();
  return (
    <html lang="es" data-type={themeType ?? undefined} className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        {themeType && <style dangerouslySetInnerHTML={{ __html: themeCss(themeType) }} />}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#contenido" className="skip-link">Saltar al contenido</a>
        {adminView && flags.maintenance && (
          <div className="admin-bar" role="status">
            La web está cerrada al público. <Link href="/admin">Gestionarla</Link>
          </div>
        )}
        {access === "ok" && <Header profile={member} />}
        <div id="contenido" tabIndex={-1}>{children}</div>
        <footer className="site-foot">
          <div className="foot-rule"><i /></div>
          <p>Hecho por <b>Rusito</b> para el equipo <b>KBT</b></p>
          <div className="foot-rule"><i /></div>
        </footer>
        {access === "ok" && member && <Walker mine={member.favorite_pokemon} others={favorites.filter((f) => f.key !== member.id)} mineName={member.display_name} />}
        <PwaSetup />
      </body>
    </html>
  );
}
