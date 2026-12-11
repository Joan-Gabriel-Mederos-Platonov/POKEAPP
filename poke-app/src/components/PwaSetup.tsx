"use client";
// Poke KBT · src/components/PwaSetup.tsx
// Registra el service worker (solo en producción) para poder instalar la app y ver "Sin conexión".
import { useEffect } from "react";

export default function PwaSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const register = () => navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((e) => console.error("[sw]", e));
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);
  return null;
}
