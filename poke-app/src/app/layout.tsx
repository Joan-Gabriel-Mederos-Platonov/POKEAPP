import type { Metadata } from "next";
import { JetBrains_Mono, Manrope, Sora } from "next/font/google";
import "./globals.css";
import { getViewer } from "@/lib/auth";
import Link from "next/link";
import Header from "@/components/Header";
import PwaSetup from "@/components/PwaSetup";

const display = Sora({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display" });
const body = Manrope({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-body" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-mono" });

export const dynamic = "force-dynamic";

export const viewport = { themeColor: "#0c0b14" };

export const metadata: Metadata = {
  title: { default: "Poke KBT", template: "%s · Poke KBT" },
  description: "La web privada de Pokémon del equipo KBT.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Poke KBT", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

// Aplica el tema guardado antes de pintar para evitar parpadeos
const themeScript = `try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { member, adminView, flags, access } = await getViewer();
  return (
    <html lang="es" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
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
        <PwaSetup />
      </body>
    </html>
  );
}
