import type { Metadata } from "next";
import { Barlow, Marcellus } from "next/font/google";
import "./globals.css";
import { getSession } from "@/lib/supabase/server";
import Header from "@/components/Header";

const serif = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-serif" });
const body = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-body" });

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Poke KBT", template: "%s · Poke KBT" },
  description: "La web privada de Pokémon del equipo KBT.",
  robots: { index: false, follow: false },
};

// Aplica el tema guardado antes de pintar para evitar parpadeos
const themeScript = `try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  return (
    <html lang="es" className={`${serif.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {session && <Header profile={session.profile} />}
        {children}
      </body>
    </html>
  );
}
