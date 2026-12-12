"use client";
// Poke KBT · src/components/MoreMenu.tsx
// Menú "Más" de la barra superior: próximas secciones, abrir/cerrar gestión (panel de admin) e instalar la app.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ADMIN_KEY, adminApi } from "@/lib/client-api";

const EXTRA = [{ href: "/equipos", label: "Teambuilder" }, { href: "/combate", label: "Combates" }, { href: "/competitivo", label: "Competitivo" }, { href: "/trivia", label: "Trivia semanal" }, { href: "/siluetas", label: "¿Quién es ese Pokémon?" }, { href: "/nuzlocke", label: "Salas de Nuzlocke" }, { href: "/retos", label: "Retos" }, { href: "/hackroms", label: "Hackroms" }];
const SOON: string[] = [];

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };

export default function MoreMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onInstall = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); };
    window.addEventListener("beforeinstallprompt", onInstall);
    return () => window.removeEventListener("beforeinstallprompt", onInstall);
  }, []);

  useEffect(() => {
    if (!open) return;
    setAdmin(Boolean(sessionStorage.getItem(ADMIN_KEY)));
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  async function closeAdmin() {
    setOpen(false);
    await adminApi("logout");
    sessionStorage.removeItem(ADMIN_KEY);
    router.refresh();
  }

  return (
    <div className="more" ref={ref}>
      <button className={`more-btn ${open ? "open" : ""}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu">
        Más <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="more-menu" role="menu">
          <div className="more-nav">
            <Link href="/" className="more-item" role="menuitem" onClick={() => setOpen(false)}>Inicio</Link>
            <Link href="/pokedex" className="more-item" role="menuitem" onClick={() => setOpen(false)}>Pokédex</Link>
            <Link href="/regiones" className="more-item" role="menuitem" onClick={() => setOpen(false)}>Regiones</Link>
            <Link href="/movimientos" className="more-item" role="menuitem" onClick={() => setOpen(false)}>Movimientos</Link>
            <Link href="/objetos" className="more-item" role="menuitem" onClick={() => setOpen(false)}>Objetos</Link>
            <Link href="/estados" className="more-item" role="menuitem" onClick={() => setOpen(false)}>Estados, climas y campos</Link>
            <Link href="/tipos" className="more-item" role="menuitem" onClick={() => setOpen(false)}>Tabla de tipos</Link>
            <hr />
          </div>
          {EXTRA.map((l) => (
            <Link key={l.href} href={l.href} className="more-item" role="menuitem" onClick={() => setOpen(false)}>{l.label}</Link>
          ))}
          {SOON.map((s) => (
            <span key={s} className="more-item soon" role="menuitem" aria-disabled="true">{s}<small>Pronto</small></span>
          ))}
          <hr />
          {admin ? (
            <>
              <Link href="/admin" className="more-item" role="menuitem" onClick={() => setOpen(false)}>⚙ Ir a gestión</Link>
              <button className="more-item" role="menuitem" onClick={closeAdmin}>⚙ Cerrar gestión</button>
            </>
          ) : (
            <Link href="/admin" className="more-item" role="menuitem" onClick={() => setOpen(false)}>⚙ Abrir gestión</Link>
          )}
          {install && (
            <>
              <hr />
              <button className="more-item" role="menuitem" onClick={async () => { setOpen(false); await install.prompt(); setInstall(null); }}>⤓ Instalar app</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
