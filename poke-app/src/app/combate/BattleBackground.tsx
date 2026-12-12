// Poke KBT · src/app/combate/BattleBackground.tsx
// Fondos del campo de combate dibujados con SVG propio (8 escenas). Se elige uno al azar en cada combate.
const SVG = (props: { children: React.ReactNode }) => (
  <svg className="b-bg" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{props.children}</svg>
);
const sky = (id: string, a: string, b: string) => (
  <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
);
// Posiciones fijas "aleatorias" para estrellas, copos, brasas… (iguales en servidor y navegador)
const dots = (n: number, seed: number, maxY: number) => Array.from({ length: n }, (_, i) => {
  const r = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  const x = (r - Math.floor(r)) * 800;
  const r2 = Math.sin(i * 39.346 + seed * 11.135) * 24634.6345;
  return { x, y: (r2 - Math.floor(r2)) * maxY, s: 0.6 + ((i * 7) % 5) * 0.35 };
});

export default function BattleBackground({ scene }: { scene: string }) {
  switch (scene) {
    case "playa": return (
      <SVG>{sky("s", "#4aa3e6", "#ffd9a8")}<rect width="800" height="450" fill="url(#s)" />
        <circle cx="640" cy="120" r="46" fill="#fff4c7" opacity=".9" />
        <rect y="200" width="800" height="90" fill="#2f86c9" /><rect y="200" width="800" height="12" fill="#5fb2ea" />
        {[225, 248, 270].map((y, i) => <path key={y} d={`M${-40 + i * 30} ${y} q 40 -8 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0`} stroke="#bfe6ff" strokeWidth="2" fill="none" opacity=".5" />)}
        <path d="M0 280 Q 200 262 400 282 T 800 276 V450 H0Z" fill="#f2d49b" /><path d="M0 330 Q 300 315 800 336 V450 H0Z" fill="#e8c283" />
      </SVG>
    );
    case "cueva": return (
      <SVG>{sky("s", "#1d1726", "#3a2f45")}<rect width="800" height="450" fill="url(#s)" />
        <path d="M0 0 H800 V40 L770 110 L740 45 L700 90 L660 30 L610 130 L570 40 L520 80 L470 30 L430 105 L390 35 L340 70 L300 25 L250 120 L210 40 L170 85 L120 30 L80 100 L40 35 L0 70Z" fill="#120d19" />
        <path d="M0 250 Q 200 230 400 255 T 800 245 V450 H0Z" fill="#3e3349" /><path d="M0 320 Q 400 300 800 330 V450 H0Z" fill="#4a3e57" />
        {[[90, 250], [700, 240], [520, 262], [300, 258]].map(([x, y], i) => <polygon key={i} points={`${x},${y} ${x + 8},${y - 26} ${x + 16},${y}`} fill="#7fdcff" opacity=".7" />)}
      </SVG>
    );
    case "nieve": return (
      <SVG>{sky("s", "#8fb3dc", "#e8f2ff")}<rect width="800" height="450" fill="url(#s)" />
        <path d="M0 230 L120 110 L200 180 L320 70 L440 190 L540 100 L660 200 L760 120 L800 160 V260 H0Z" fill="#c9d6e8" />
        <path d="M320 70 L280 110 L300 112 L320 95 L345 115 L360 108Z M120 110 L95 135 L115 133 L130 122Z M540 100 L515 128 L540 120 L560 130Z" fill="#fff" />
        <path d="M0 255 Q 200 238 400 258 T 800 250 V450 H0Z" fill="#f3f7fd" /><path d="M0 330 Q 400 310 800 338 V450 H0Z" fill="#e3ecf8" />
        {dots(40, 3, 450).map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.s * 1.8} fill="#fff" opacity=".8" />)}
      </SVG>
    );
    case "desierto": return (
      <SVG>{sky("s", "#f0a858", "#fde3b0")}<rect width="800" height="450" fill="url(#s)" />
        <circle cx="160" cy="110" r="60" fill="#fff1c2" opacity=".85" />
        <path d="M0 230 Q 150 190 300 228 T 600 220 T 800 215 V300 H0Z" fill="#e2a85a" />
        <path d="M0 270 Q 250 240 500 272 T 800 262 V450 H0Z" fill="#edbd6e" /><path d="M0 340 Q 400 318 800 345 V450 H0Z" fill="#e0aa58" />
        <path d="M660 250 v-50 a10 10 0 0 1 20 0 v50 M680 215 h14 v-18 a7 7 0 0 1 14 0 v32 h-28 M660 225 h-12 v-14 a7 7 0 0 0 -14 0 v26 h26" fill="#3f7a3a" />
      </SVG>
    );
    case "volcan": return (
      <SVG>{sky("s", "#2a0d12", "#a1381d")}<rect width="800" height="450" fill="url(#s)" />
        <path d="M200 240 L360 70 L420 70 L600 240Z" fill="#2a0f10" /><path d="M360 70 L380 120 L395 90 L410 125 L420 70Z" fill="#ff7a2e" />
        <ellipse cx="390" cy="66" rx="40" ry="10" fill="#ffb347" opacity=".8" />
        <path d="M0 250 Q 200 232 400 255 T 800 246 V450 H0Z" fill="#45191a" /><path d="M0 330 Q 400 310 800 335 V450 H0Z" fill="#561f1b" />
        <path d="M80 300 q 60 10 120 -4 t 140 6" stroke="#ff7a2e" strokeWidth="3" fill="none" opacity=".6" />
        {dots(26, 5, 260).map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.s * 1.4} fill="#ffb347" opacity=".75" />)}
      </SVG>
    );
    case "bosque": return (
      <SVG>{sky("s", "#0c1630", "#273c66")}<rect width="800" height="450" fill="url(#s)" />
        <circle cx="640" cy="90" r="34" fill="#f4f1d0" /><circle cx="652" cy="82" r="30" fill="#1a2a4c" opacity=".35" />
        {dots(50, 7, 200).map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.s * 0.9} fill="#fff" opacity=".7" />)}
        {[30, 110, 190, 560, 640, 720, 790].map((x, i) => <polygon key={x} points={`${x - 45},${250} ${x},${110 + (i % 3) * 25} ${x + 45},250`} fill="#0b1424" />)}
        <path d="M0 245 Q 200 228 400 250 T 800 242 V450 H0Z" fill="#1d3a2b" /><path d="M0 330 Q 400 310 800 335 V450 H0Z" fill="#244634" />
        {dots(14, 9, 120).map((d, i) => <circle key={i} cx={d.x} cy={260 + d.y} r={2.2} fill="#e8ff7a" opacity=".85" />)}
      </SVG>
    );
    case "estadio": return (
      <SVG>{sky("s", "#1e2f52", "#3b5a8f")}<rect width="800" height="450" fill="url(#s)" />
        <rect y="90" width="800" height="140" fill="#2b2f45" />
        {Array.from({ length: 4 }, (_, r) => <rect key={r} y={100 + r * 32} width="800" height="22" fill={r % 2 ? "#363b57" : "#30344e"} />)}
        {dots(160, 11, 120).map((d, i) => <circle key={i} cx={d.x} cy={104 + d.y} r="3" fill={["#ff6a5c", "#ffd447", "#7fc4ff", "#f4f1f8"][i % 4]} opacity=".55" />)}
        {[120, 400, 680].map((x) => <g key={x}><rect x={x - 3} y="20" width="6" height="70" fill="#1a1d2c" /><ellipse cx={x} cy="22" rx="26" ry="8" fill="#fffbe0" opacity=".9" /></g>)}
        <rect y="230" width="800" height="220" fill="#3f9a4a" /><rect y="230" width="800" height="6" fill="#e9f5e9" opacity=".8" />
        <ellipse cx="400" cy="330" rx="120" ry="40" stroke="#e9f5e9" strokeWidth="4" fill="none" opacity=".7" />
        <line x1="400" y1="236" x2="400" y2="450" stroke="#e9f5e9" strokeWidth="4" opacity=".7" />
      </SVG>
    );
    default: return (
      <SVG>{sky("s", "#6cbcee", "#d6f1ff")}<rect width="800" height="450" fill="url(#s)" />
        <circle cx="660" cy="90" r="40" fill="#fff6c9" opacity=".9" />
        {[[160, 80], [420, 60], [560, 120]].map(([x, y], i) => <g key={i} fill="#fff" opacity=".85"><ellipse cx={x} cy={y} rx="46" ry="16" /><ellipse cx={x + 26} cy={y - 10} rx="26" ry="14" /></g>)}
        <path d="M0 230 Q 120 170 260 220 T 520 205 T 800 215 V300 H0Z" fill="#5fae4c" />
        <path d="M0 255 Q 200 236 400 258 T 800 250 V450 H0Z" fill="#86cc63" /><path d="M0 330 Q 400 310 800 338 V450 H0Z" fill="#78bf57" />
      </SVG>
    );
  }
}
