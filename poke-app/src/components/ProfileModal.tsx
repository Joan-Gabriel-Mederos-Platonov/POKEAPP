"use client";
import { THEME_OPTIONS } from "@/lib/theme";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { prepareAvatar } from "@/lib/image-client";
import { createPortal } from "react-dom";
import { BIO_MAX, TAG_COLORS, TAG_MAX, type Profile } from "@/lib/profile";
import { TYPES, spriteUrl } from "@/lib/pokemon";
import { dexApi, memberApi, type ApiResult } from "@/lib/client-api";

type ActionResult = { ok: boolean; message: string };
const toResult = (r: ApiResult): ActionResult => ({ ok: r.ok, message: (r.ok ? r.message : r.error) ?? "" });
const call = async (action: string, data: Record<string, unknown> = {}) => toResult(await memberApi(action, data));
import Avatar, { Tag } from "./Avatar";
import PokemonPicker, { pokemonName } from "./PokemonPicker";

type TabKey = "perfil" | "logros" | "etiqueta" | "favoritos" | "cuenta";
const TABS: { key: TabKey; label: string }[] = [
  { key: "perfil", label: "Perfil" }, { key: "logros", label: "Logros" }, { key: "etiqueta", label: "Etiqueta" },
  { key: "favoritos", label: "Favoritos" }, { key: "cuenta", label: "Cuenta" },
];

function Feedback({ result }: { result: ActionResult | null }) {
  if (!result) return null;
  return <p className={result.ok ? "success" : "error"}>{result.message}</p>;
}

export default function ProfileModal({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const [tab, setTab] = useState<TabKey>("perfil");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal panel member-modal" role="dialog" aria-modal="true" aria-label="Tu cuenta">
        <button className="modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        <h2 className="modal-title">Hola, {profile.display_name}</h2>
        <div className="tabs">
          {TABS.map((t) => (
            <button key={t.key} className={`tab ${tab === t.key ? "active" : ""}`} onClick={() => setTab(t.key)}>{t.label}</button>
          ))}
        </div>
        {tab === "perfil" && <ProfileTab profile={profile} />}
        {tab === "logros" && <AchievementsTab />}
        {tab === "etiqueta" && <TagTab profile={profile} />}
        {tab === "favoritos" && <FavoritesTab profile={profile} />}
        {tab === "cuenta" && <AccountTab />}
      </div>
    </div>,
    document.body,
  );
}

function ProfileTab({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [phrase, setPhrase] = useState(profile.bio ?? "");
  const [favPokemon, setFavPokemon] = useState(profile.favorite_pokemon);
  const [favType, setFavType] = useState(profile.favorite_type ?? "");
  const [theme, setTheme] = useState(profile.theme ?? "");
  const [avatarPokemon, setAvatarPokemon] = useState(profile.avatar_pokemon);
  const [avatarV, setAvatarV] = useState(profile.avatar_v);
  const fileRef = useRef<HTMLInputElement>(null);
  const preview = { ...profile, avatar_pokemon: avatarPokemon, favorite_pokemon: favPokemon, avatar_v: avatarV };

  const run = (fn: () => Promise<ActionResult>) => start(async () => { const r = await fn(); setResult(r); if (r.ok) router.refresh(); });

  return (
    <div>
      <div className="panel pm-box" style={{ textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}><Avatar profile={preview} size={80} /></div>
        <h3 style={{ color: "var(--text)" }}>Foto de perfil</h3>
        <p className="muted small" style={{ margin: "4px 0 12px" }}>
          Se ve en tu ficha, en las salas y en los combates. Si no eliges ninguna, se usa tu Pokémon favorito.
        </p>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          run(async () => {
            try {
              const { small, large } = await prepareAvatar(file);
              const r = await memberApi("avatar", { small, large });
              if (r.ok) setAvatarV(r.avatar_v as number);
              return toResult(r);
            } catch (err) {
              return { ok: false, message: (err as Error).message };
            }
          });
        }} />
        <div className="pm-avatar-actions">
          <button className="btn" disabled={pending} onClick={() => fileRef.current?.click()}>{pending ? "Subiendo…" : "Subir imagen"}</button>
          <button className="btn" disabled={pending} onClick={() => { setAvatarPokemon(null); setAvatarV(null); run(() => call("remove_avatar")); }}>Quitar</button>
        </div>
        <PokemonPicker value={avatarPokemon} onChange={(id) => { setAvatarPokemon(id); }} placeholder="O elige un Pokémon…" />
        {avatarV ? <p className="muted small" style={{ margin: "8px 0 0" }}>Tienes una foto subida: tiene prioridad sobre el Pokémon. Quítala para usar el Pokémon.</p> : null}
      </div>

      <div className="field">
        <label>Nombre visible</label>
        <input className="input" value={displayName} maxLength={24} onChange={(e) => setDisplayName(e.target.value)} />
      </div>
      <div className="field">
        <label>Tu frase ({phrase.length}/{BIO_MAX})</label>
        <input className="input" value={phrase} maxLength={BIO_MAX} onChange={(e) => setPhrase(e.target.value)} placeholder="Algo que te represente" />
      </div>
      <div className="pm-two">
        <div className="field">
          <label>Pokémon favorito</label>
          <PokemonPicker value={favPokemon} onChange={setFavPokemon} />
        </div>
        <div className="field">
          <label>Tipo favorito</label>
          <select className="input" value={favType} onChange={(e) => setFavType(e.target.value)}>
            <option value="">Sin elegir</option>
            {TYPES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <label>Color de la web</label>
        <select className="input" value={theme} onChange={(e) => setTheme(e.target.value)}>
          {THEME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
      <Feedback result={result} />
      <button className="btn btn-gold btn-block" disabled={pending} onClick={() => run(async () => {
        const r = await call("profile", { display_name: displayName, bio: phrase, favorite_pokemon: favPokemon, favorite_type: favType || null, avatar_pokemon: avatarPokemon });
        if (!r.ok || theme === (profile.theme ?? "")) return r;
        return call("theme", { theme });
      })}>
        {pending ? "Guardando…" : "Guardar perfil"}
      </button>
    </div>
  );
}

function TagTab({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [text, setText] = useState(profile.tag_text ?? "");
  const [color, setColor] = useState(profile.tag_color ?? TAG_COLORS[0]);
  const run = (fn: () => Promise<ActionResult>) => start(async () => { const r = await fn(); setResult(r); if (r.ok) router.refresh(); });

  return (
    <div>
      <div className="panel pm-box">
        <b>{profile.display_name}</b> <Tag text={text.toUpperCase() || null} color={color} />
      </div>
      <div className="field">
        <label>Texto (máximo {TAG_MAX} caracteres)</label>
        <input className="input" value={text} maxLength={TAG_MAX} onChange={(e) => setText(e.target.value)} />
      </div>
      <div className="field">
        <label>Color</label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {TAG_COLORS.map((c) => (
            <button key={c} onClick={() => setColor(c)} aria-label={`Color ${c}`} style={{
              width: 24, height: 24, borderRadius: "50%", background: c, cursor: "pointer",
              border: color === c ? "2px solid var(--text)" : "1px solid var(--border)", outline: color === c ? "2px solid var(--teal)" : "none",
            }} />
          ))}
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ width: 34, height: 28, border: "1px solid var(--border)", background: "none", cursor: "pointer" }} />
        </div>
      </div>
      <Feedback result={result} />
      <div className="row">
        <button className="btn btn-gold" disabled={pending} onClick={() => run(() => call("tag", { text, color }))}>Guardar etiqueta</button>
        <button className="btn" disabled={pending} onClick={() => { setText(""); run(() => call("tag", { text: null })); }}>Quitar</button>
      </div>
    </div>
  );
}

function FavoritesTab({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [team, setTeam] = useState<(number | null)[]>(() => [...profile.dream_team, ...Array(6).fill(null)].slice(0, 6));
  const [pickerKey, setPickerKey] = useState(0);

  return (
    <div>
      <p className="muted small" style={{ marginTop: 0 }}>Tu equipo soñado: hasta 6 Pokémon. Se verá en tu ficha de miembro. ({team.filter(Boolean).length}/6)</p>
      <div className="grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", marginBottom: 14 }}>
        {team.map((id, i) => (
          <div key={i} className="panel" style={{ padding: 8, textAlign: "center", background: "var(--panel-2)", minHeight: 96 }}>
            {id ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img loading="lazy" decoding="async" src={spriteUrl(id)} alt="" width={56} height={56} style={{ imageRendering: "pixelated" }} />
                <div className="small" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{pokemonName(id)}</div>
                <button className="btn-link small" onClick={() => setTeam((t) => t.map((x, k) => (k === i ? null : x)))}>Quitar</button>
              </>
            ) : <div className="muted small" style={{ paddingTop: 34 }}>Hueco libre</div>}
          </div>
        ))}
      </div>
      <div className="field">
        <label>Añadir Pokémon</label>
        <PokemonPicker key={pickerKey} value={null} onChange={(id) => {
          if (!id) return;
          setTeam((t) => {
            const free = t.indexOf(null);
            if (free === -1) return t;
            const copy = [...t]; copy[free] = id; return copy;
          });
          setPickerKey((k) => k + 1);
        }} />
      </div>
      <Feedback result={result} />
      <button className="btn btn-gold btn-block" disabled={pending} onClick={() => start(async () => {
        const r = await call("team", { ids: team.filter((x): x is number => x !== null) }); setResult(r); if (r.ok) router.refresh();
      })}>Guardar favoritos</button>
    </div>
  );
}

function AccountTab() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r: ActionResult = next !== repeat ? { ok: false, message: "Las contraseñas nuevas no coinciden." } : await call("change_password", { current, password: next });
        setResult(r);
        if (r.ok) { setCurrent(""); setNext(""); setRepeat(""); }
      });
    }}>
      <div className="field"><label>Contraseña actual</label><input className="input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /></div>
      <div className="field"><label>Contraseña nueva</label><input className="input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required /></div>
      <div className="field"><label>Repite la contraseña nueva</label><input className="input" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} required /></div>
      <p className="muted small">Entre 6 y 72 caracteres. Se cerrará la sesión en tus otros dispositivos.</p>
      <Feedback result={result} />
      <button className="btn btn-gold btn-block" disabled={pending} type="submit">Cambiar contraseña</button>
      <div style={{ marginTop: 16 }}>
        <button type="button" className="btn-link" onClick={() => start(async () => { await memberApi("logout"); window.location.href = "/acceso"; })}>Cerrar sesión</button>
      </div>
    </form>
  );
}

type AchView = { id: string; name: string; desc: string; icon: string; group: string; goal: number; value: number; done: boolean; pending: boolean };

function AchievementsTab() {
  const [list, setList] = useState<AchView[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    dexApi<{ achievements: AchView[] }>("achievements").then((r) => {
      if (!alive) return;
      if (r.ok && r.achievements) setList(r.achievements); else setError(r.error ?? "No se pudieron cargar los logros.");
    });
    return () => { alive = false; };
  }, []);
  if (error) return <p className="error">{error}</p>;
  if (!list) return <p className="muted">Cargando logros…</p>;
  const groups = [...new Set(list.map((a) => a.group))];
  return (
    <div>
      <div className="ach-head"><b>{list.filter((a) => a.done).length} de {list.length} logros</b><span className="small muted">Se calculan solos con lo que haces en la web.</span></div>
      {groups.map((g) => (
        <section key={g}>
          <h3 className="ach-group">{g}</h3>
          <div className="ach-grid">
            {list.filter((a) => a.group === g).map((a) => (
              <div key={a.id} className={`ach ${a.done ? "done" : ""} ${a.pending ? "pending" : ""}`} title={a.desc}>
                <span className="ach-icon" aria-hidden="true">{a.icon}</span>
                <b>{a.name}</b>
                <small>{a.pending ? "Próximamente" : a.done ? "¡Conseguido!" : a.desc}</small>
                {!a.pending && !a.done && (
                  <>
                    <div className="dexbar-track"><i className="caught" style={{ width: `${(a.value / a.goal) * 100}%` }} /></div>
                    <small>{a.value}/{a.goal}</small>
                  </>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
