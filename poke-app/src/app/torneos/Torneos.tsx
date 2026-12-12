"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { tournamentsApi } from "@/lib/client-api";
import { PVP_FORMATS, pvpFormatName } from "@/lib/pvp";

type Item = { id: string; name: string; format: string; status: "open" | "active" | "finished"; max_players: number; count: number; joined: boolean; creator: string; winner: string | null; mine: boolean };
export const STATUS: Record<string, string> = { open: "Inscripciones abiertas", active: "En marcha", finished: "Terminado", cancelled: "Cancelado" };

export default function Torneos() {
  const router = useRouter();
  const [list, setList] = useState<Item[] | null>(null);
  const [name, setName] = useState("");
  const [format, setFormat] = useState("gen9randombattle");
  const [max, setMax] = useState(8);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await tournamentsApi<{ tournaments: Item[] }>("list");
    if (r.ok) setList(r.tournaments ?? []); else setMsg({ text: r.error ?? "Error del servidor.", bad: true });
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const create = async () => {
    setBusy(true);
    const r = await tournamentsApi<{ id: string }>("create", { name, format, max_players: max });
    setBusy(false);
    if (!r.ok) return setMsg({ text: r.error ?? "Error del servidor.", bad: true });
    router.push(`/torneos/${r.id}`);
  };

  const groups: [string, Item[]][] = [
    ["Abiertos", (list ?? []).filter((t) => t.status === "open")],
    ["En marcha", (list ?? []).filter((t) => t.status === "active")],
    ["Terminados", (list ?? []).filter((t) => t.status === "finished").slice(0, 8)],
  ];

  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(260px, 1fr)", alignItems: "start" }}>
      <div>
        {msg && <p className="small" style={{ color: msg.bad ? "var(--danger)" : "var(--ok)" }}>{msg.text}</p>}
        {!list && <p className="muted small">Cargando los torneos…</p>}
        {list && !list.length && <section className="panel panel-pad"><p style={{ margin: 0 }}>Todavía no hay torneos. ¡Crea el primero!</p></section>}
        {groups.map(([title, items]) => items.length > 0 && (
          <section key={title} className="panel panel-pad" style={{ marginBottom: 12 }}>
            <div className="label">{title}</div>
            <div className="tour-list">
              {items.map((t) => (
                <Link key={t.id} href={`/torneos/${t.id}`} className="tour-item">
                  <div>
                    <b>{t.name}</b>{t.mine && <span className="small muted"> · tuyo</span>}
                    <div className="small muted">{pvpFormatName(t.format)} · {t.count}/{t.max_players} jugadores · creado por {t.creator}{t.winner && ` · 🏆 ${t.winner}`}</div>
                  </div>
                  {t.joined && t.status !== "finished" && <span className="pill teal">Apuntado</span>}
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      <section className="panel panel-pad">
        <div className="label">Crear un torneo</div>
        <div className="field"><label htmlFor="t-name">Nombre</label><input id="t-name" className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Copa KBT de invierno" /></div>
        <div className="field"><label htmlFor="t-format">Formato</label>
          <select id="t-format" className="input" value={format} onChange={(e) => setFormat(e.target.value)}>
            {PVP_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="t-max">Jugadores como máximo</label>
          <select id="t-max" className="input" value={max} onChange={(e) => setMax(Number(e.target.value))}>
            {[4, 8, 12, 16].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <button type="button" className="btn btn-gold btn-block" disabled={busy || name.trim().length < 3} onClick={create}>Crear torneo</button>
        <p className="small muted" style={{ margin: "10px 0 0" }}>Se avisa por Discord. Quien lo crea decide cuándo empezar (mínimo 3 jugadores). Si hay un número impar, alguien pasa la primera ronda sin jugar.</p>
      </section>
    </div>
  );
}
