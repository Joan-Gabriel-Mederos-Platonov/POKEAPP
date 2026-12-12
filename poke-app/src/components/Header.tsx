"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Profile } from "@/lib/profile";
import { DiscordIcon, FullscreenIcon, MoonIcon, SunIcon, UserIcon } from "./Icons";
import dynamic from "next/dynamic";
import MoreMenu from "./MoreMenu";
import { SECTIONS } from "@/lib/sections";
const ProfileModal = dynamic(() => import("./ProfileModal"), { ssr: false });

export const DISCORD_URL = "https://discord.gg/vsCp3BtNPj";

// Inicio + todas las secciones. Las de «wide» solo salen en pantallas muy anchas y las de «more» solo en el móvil
// (en escritorio están en el menú «Más»). En el móvil la fila de enlaces se desplaza de lado.
const NAV = [{ href: "/", label: "Inicio", place: "bar" as const }, ...SECTIONS.map((s) => ({ href: s.href, label: s.label, place: s.place }))];

export default function Header({ profile }: { profile: Profile | null }) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [fullscreen, setFullscreen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  // Barra de progreso de lectura (sin re-render: se cambia el estilo directamente)
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [pathname]);

  // En el móvil, deja visible el enlace de la sección actual dentro de la fila desplazable
  useEffect(() => {
    const el = navRef.current?.querySelector<HTMLElement>("a.active");
    const nav = navRef.current;
    if (el && nav && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: el.offsetLeft - nav.clientWidth / 2 + el.clientWidth / 2 });
  }, [pathname]);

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
        <nav className="nav" ref={navRef} aria-label="Secciones">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} prefetch={false} className={`nav-${n.place}${isActive(n.href) ? " active" : ""}`} aria-current={isActive(n.href) ? "page" : undefined}>{n.label}</Link>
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
      <div className="read-progress" aria-hidden="true"><div ref={progressRef} /></div>
      {profile && profileOpen && <ProfileModal profile={profile} onClose={() => setProfileOpen(false)} />}
    </header>
  );
}
