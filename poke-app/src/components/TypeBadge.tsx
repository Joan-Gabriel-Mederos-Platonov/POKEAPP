import { TYPE_COLOR, TYPE_NAME, type TypeId } from "@/lib/pokemon";

export default function TypeBadge({ type, small }: { type: TypeId; small?: boolean }) {
  return (
    <span className="type-badge" style={{ background: TYPE_COLOR[type], ...(small ? { minWidth: 0, padding: "3px 9px", fontSize: ".64rem" } : {}) }}>
      {TYPE_NAME[type]}
    </span>
  );
}
