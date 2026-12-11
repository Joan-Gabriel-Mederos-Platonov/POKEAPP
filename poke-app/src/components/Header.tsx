"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Profile } from "@/lib/profile";
import { DiscordIcon, FullscreenIcon, MoonIcon, SunIcon, UserIcon } from "./Icons";
import dynamic from "next/dynamic";
import MoreMenu from "./MoreMenu";
const ProfileModal = dynamic(() => import("./ProfileModal"), { ssr: false });

export const DISCORD_URL = "https://discord.gg/vsCp3BtNPj";

const NAV = [
  { href: "/", label: "Inicio" },
  { href: "/pokedex", label: "Pokédex" },
  { href: "/regiones", label: "Regiones" },
  { href: "/movimientos", label: "Movimientos" },
  { href: "/objetos", label: "Objetos" },
  { href: "/estados", label: "Estados" },
  { href: "/tipos", label: "Tipos" },
];

export default function Header({ profile }: { profile: Profile | null }) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [fullscreen, setFullscreen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="header">
      <div className="header-inner">
        <Link href="/" className="brand" aria-label="Poke KBT, inicio">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-text">Poke <em>KBT</em></span>
        </Link>
        <nav className="nav">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={isActive(n.href) ? "active" : ""}>{n.label}</Link>
          ))}
        </nav>
        <MoreMenu />
        <div className="header-actions">
          <a className="icon-btn" href={DISCORD_URL} target="_blank" rel="noreferrer" title="Nuestro Discord" aria-label="Discord"><DiscordIcon /></a>
          <button className="icon-btn" onClick={toggleTheme} title={theme === "dark" ? "Modo claro" : "Modo oscuro"} aria-label="Cambiar tema">
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          </button>
          {profile ? (
            <button className={`icon-btn ${profileOpen ? "active" : ""}`} onClick={() => setProfileOpen(true)} title="Tu cuenta" aria-label="Tu cuenta"><UserIcon /></button>
          ) : (
            <Link className="icon-btn" href="/acceso" title="Entrar" aria-label="Entrar"><UserIcon /></Link>
          )}
          <button className={`icon-btn ${fullscreen ? "active" : ""}`} onClick={toggleFullscreen} title="Pantalla completa" aria-label="Pantalla completa"><FullscreenIcon /></button>
        </div>
      </div>
      {profile && profileOpen && <ProfileModal profile={profile} onClose={() => setProfileOpen(false)} />}
    </header>
  );
}
