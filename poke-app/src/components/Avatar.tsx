import type { Profile } from "@/lib/profile";
import { artworkUrl } from "@/lib/pokemon";

export function avatarSrc(p: Pick<Profile, "avatar_pokemon" | "favorite_pokemon"> & Partial<Pick<Profile, "id" | "avatar_v">>, size = 128) {
  if (p.avatar_v && p.id) return `/api/avatar?id=${p.id}&v=${p.avatar_v}${size <= 128 ? "&s=1" : ""}`;
  if (p.avatar_pokemon) return artworkUrl(p.avatar_pokemon);
  if (p.favorite_pokemon) return artworkUrl(p.favorite_pokemon);
  return null;
}

export default function Avatar({ profile, size = 40 }: { profile: Pick<Profile, "avatar_pokemon" | "favorite_pokemon" | "display_name"> & Partial<Pick<Profile, "id" | "avatar_v">>; size?: number }) {
  const src = avatarSrc(profile, size);
  if (!src) {
    return (
      <div className="avatar avatar-fallback" style={{ width: size, height: size, fontSize: size * 0.42 }}>
        {profile.display_name.slice(0, 1).toUpperCase()}
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="avatar" src={src} alt="" width={size} height={size} style={{ width: size, height: size }} />;
}

export function Tag({ text, color }: { text: string | null; color: string | null }) {
  if (!text) return null;
  return <span className="tag" style={{ background: color ?? "#c9a45c" }}>{text}</span>;
}
