// Poke KBT · src/components/NatureTable.tsx — tabla de naturalezas (sube / baja). La usan /naturalezas y /competitivo.
import { STAT_SHORT, type Nature } from "@/lib/competitive";

export default function NatureTable({ natures }: { natures: Nature[] }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table className="nat-table">
        <thead><tr><th>Naturaleza</th><th>Sube</th><th>Baja</th></tr></thead>
        <tbody>
          {[...natures].sort((a, b) => Number(!a.up) - Number(!b.up) || a.name.localeCompare(b.name, "es")).map((n) => (
            <tr key={n.id}>
              <td><b>{n.name}</b></td>
              <td style={{ color: n.up ? "var(--ok)" : "var(--muted)" }}>{n.up ? `+ ${STAT_SHORT[n.up]}` : "—"}</td>
              <td style={{ color: n.down ? "var(--danger)" : "var(--muted)" }}>{n.down ? `− ${STAT_SHORT[n.down]}` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
