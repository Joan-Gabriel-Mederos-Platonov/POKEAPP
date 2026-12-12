"use client";
// Poke KBT · src/components/MoreMenu.tsx
// Menú "Más" de la barra superior: secciones que no caben en la barra (por grupos), gestión (panel de admin)
// e instalar la app. En el móvil las secciones ya están en la fila desplazable y aquí solo queda lo demás.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ADMIN_KEY, adminApi } from "@/lib/client-api";
import { GROUPS, SECTIONS } from "@/lib/sections";
import { WALKER_EVENT, WALKER_KEY, walkerEnabled } from "./Walker";

const MENU = GROUPS.map((g) => ({ ...g, items: SECTIONS.filter((s) => s.group === g.id && s.place !== "bar") })).filter((g) => g.items.length);

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };

export default function MoreMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [howto, setHowto] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [walker, setWalker] = useState(true);
  function toggleWalker() {
    const next = !walker;
    setWalker(next);
    try { localStorage.setItem(WALKER_KEY, next ? "on" : "off"); } catch {}
    window.dispatchEvent(new Event(WALKER_EVENT));
  }
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setStandalone(window.matchMedia("(display-mode: standalone)").matches);
    setWalker(walkerEnabled());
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
          <div className="more-links">
            {MENU.map((g) => (
              <div key={g.id} className={g.items.every((i) => i.place === "wide") ? "more-group more-wide" : "more-group"}>
                <div className="more-head">{g.title}</div>
                {g.items.map((l) => (
                  <Link key={l.href} prefetch={false} href={l.href} className={`more-item${l.place === "wide" ? " more-wide" : ""}`} role="menuitem" onClick={() => setOpen(false)}>{l.title}</Link>
                ))}
              </div>
            ))}
            <hr />
          </div>
          {admin ? (
            <>
              <Link href="/admin" className="more-item" role="menuitem" onClick={() => setOpen(false)}>⚙ Ir a gestión</Link>
              <button className="more-item" role="menuitem" onClick={closeAdmin}>⚙ Cerrar gestión</button>
            </>
          ) : (
            <Link href="/admin" className="more-item" role="menuitem" onClick={() => setOpen(false)}>⚙ Abrir gestión</Link>
          )}
          <button className="more-item" role="menuitem" onClick={toggleWalker} aria-pressed={walker}>{walker ? "☑" : "☐"} Pokémon paseando</button>
          <Link href="/creditos" className="more-item" role="menuitem" onClick={() => setOpen(false)}>♡ Créditos</Link>
          {!standalone && <hr />}
          {!standalone && <button className="more-item" role="menuitem" onClick={async () => {
            if (install) { setOpen(false); await install.prompt(); setInstall(null); } else setHowto(!howto);
          }}>⤓ Instalar app</button>}
          {howto && !install && (
            <p className="more-howto">En Chrome o Edge: menú ⋮ → <b>Instalar Poke KBT</b>. En iPhone (Safari): botón Compartir → <b>Añadir a pantalla de inicio</b>.</p>
          )}
        </div>
      )}
    </div>
  );
}
