import { CAT_COLOR, CAT_NAME, type MoveCat } from "@/lib/moves";

export default function CatBadge({ cat }: { cat: MoveCat }) {
  return <span className="cat-badge" style={{ "--c": CAT_COLOR[cat] } as React.CSSProperties}>{CAT_NAME[cat]}</span>;
}
