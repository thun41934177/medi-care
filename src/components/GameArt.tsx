import { useId } from "react";

/** Small, friendly illustrations for the brain games (pure SVG, no extra files). */
export default function GameArt({ id }: { id: string }) {
  const u = useId().replace(/:/g, "");
  if (id === "color") return <ColorArt u={u} />;
  if (id === "math") return <MathArt u={u} />;
  if (id === "memory") return <MemoryArt u={u} />;
  if (id === "pattern") return <PatternArt u={u} />;
  if (id === "odd") return <OddOneArt u={u} />;
  if (id === "count") return <CountArt u={u} />;
  if (id === "order") return <OrderArt u={u} />;
  if (id === "domino") return <DominoArt u={u} />;
  return <WordArt u={u} />;
}

type ArtProps = { u: string };

function ColorArt({ u }: ArtProps) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Colour palette">
      <defs>
        <linearGradient id={`ca-bg-${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff8e4" />
          <stop offset="1" stopColor="#ffe6bd" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#ca-bg-${u})`} />
      <circle cx="272" cy="42" r="38" fill="#ffd9a0" opacity=".55" />
      <circle cx="38" cy="168" r="30" fill="#c7f2d8" opacity=".7" />

      {/* palette */}
      <path
        d="M91 148c-26-10-40-36-32-62 9-30 42-49 74-44 22 4 34 18 30 34-3 12-16 14-25 17-11 4-19 9-18 20 1 12 14 18 11 29-3 12-24 14-40 6z"
        fill="#fdf1d6"
        stroke="#d9b46a"
        strokeWidth="5"
      />
      <circle cx="88" cy="91" r="11" fill="#e53935" />
      <circle cx="122" cy="78" r="11" fill="#1e66f5" />
      <circle cx="155" cy="93" r="11" fill="#2e9e44" />
      <circle cx="83" cy="124" r="11" fill="#f9c80e" />
      <circle cx="123" cy="118" r="11" fill="#8e44ad" />
      <circle cx="150" cy="139" r="11" fill="#fb8c00" />

      {/* brush */}
      <g transform="rotate(32 232 108)">
        <rect x="214" y="26" width="19" height="106" rx="9" fill="#b5763d" />
        <rect x="211" y="122" width="25" height="19" rx="5" fill="#e2c35a" />
        <path d="M212 140h23l-4 30c-1 6-14 6-15 0z" fill="#3f7fbf" />
        <path d="M218 156h11l-2 14c-1 4-6 4-7 0z" fill="#7db8ef" />
      </g>
      <circle cx="238" cy="58" r="5" fill="#e53935" opacity=".8" />
      <circle cx="258" cy="78" r="4" fill="#2e9e44" opacity=".8" />
      <circle cx="228" cy="86" r="3.4" fill="#f9c80e" />
    </svg>
  );
}

function MathArt({ u }: ArtProps) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Chalkboard sum">
      <defs>
        <linearGradient id={`ma-bg-${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f5ead2" />
          <stop offset="1" stopColor="#e8d6ad" />
        </linearGradient>
        <linearGradient id={`ma-board-${u}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d5a44" />
          <stop offset="1" stopColor="#0d3a2b" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#ma-bg-${u})`} />
      <circle cx="50" cy="46" r="30" fill="#cfe8d8" opacity=".55" />
      <circle cx="284" cy="160" r="34" fill="#ffd9a0" opacity=".6" />

      <rect x="26" y="28" width="268" height="144" rx="12" fill="#a9743d" />
      <rect x="35" y="37" width="250" height="126" rx="8" fill={`url(#ma-board-${u})`} />

      <text x="160" y="112" textAnchor="middle" fontFamily="Nunito, 'Noto Sans Thai', system-ui, sans-serif" fontSize="52" fontWeight="800" fill="#f8f4e6">
        2 + 3 = ?
      </text>
      <text x="62" y="146" fontFamily="Nunito, sans-serif" fontSize="22" fontWeight="700" fill="#9fd8b6" opacity=".9">1 2 3</text>
      <text x="252" y="146" fontFamily="Nunito, sans-serif" fontSize="22" fontWeight="700" fill="#f6d98a" opacity=".9">4 5</text>

      {/* chalk and duster */}
      <rect x="52" y="166" width="34" height="9" rx="4" fill="#f6d98a" transform="rotate(-8 69 170)" />
      <rect x="92" y="166" width="26" height="9" rx="4" fill="#bfe3ff" transform="rotate(6 105 170)" />
      <rect x="226" y="162" width="44" height="16" rx="5" fill="#b5763d" />
      <rect x="226" y="162" width="44" height="7" rx="3.5" fill="#e0a86a" />
      <circle cx="272" cy="58" r="3" fill="#fff" opacity=".55" />
      <circle cx="58" cy="66" r="2.2" fill="#fff" opacity=".4" />
    </svg>
  );
}

function MemoryArt({ u }: ArtProps) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Memory cards">
      <defs>
        <linearGradient id={`me-bg-${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8f3ff" />
          <stop offset="1" stopColor="#d8e9d9" />
        </linearGradient>
        <linearGradient id={`me-card-${u}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#f3e9d0" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#me-bg-${u})`} />
      <circle cx="270" cy="44" r="34" fill="#ffe6a8" opacity=".6" />
      <circle cx="48" cy="158" r="28" fill="#c9e7ff" opacity=".8" />

      {/* back card */}
      <g transform="rotate(-13 108 102)">
        <rect x="58" y="46" width="96" height="120" rx="14" fill={`url(#me-card-${u})`} stroke="#b9c9d8" strokeWidth="4" />
        <rect x="68" y="56" width="76" height="100" rx="9" fill="#2f7d63" />
        <text x="106" y="122" textAnchor="middle" fontFamily="Nunito, sans-serif" fontSize="48" fontWeight="800" fill="#e9d9a5">?</text>
      </g>

      {/* front card */}
      <g transform="rotate(10 214 104)">
        <rect x="164" y="40" width="104" height="128" rx="14" fill={`url(#me-card-${u})`} stroke="#c9a227" strokeWidth="4" />
        <path
          d="M216 66l8.4 17 18.8 2.7-13.6 13.2 3.2 18.7-16.8-8.8-16.8 8.8 3.2-18.7-13.6-13.2 18.8-2.7z"
          fill="#e2b93f"
          stroke="#b98f1d"
          strokeWidth="2"
        />
        <circle cx="188" cy="146" r="4" fill="#e53935" />
        <circle cx="216" cy="150" r="3" fill="#1e66f5" />
        <circle cx="242" cy="144" r="3.6" fill="#2e9e44" />
      </g>
    </svg>
  );
}

function PatternArt({ u }: ArtProps) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Shape pattern">
      <defs>
        <linearGradient id={`pa-bg-${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e6f7ee" />
          <stop offset="1" stopColor="#dcecff" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#pa-bg-${u})`} />
      <circle cx="42" cy="44" r="30" fill="#ffe6a8" opacity=".6" />
      <circle cx="284" cy="166" r="30" fill="#cfe8d8" opacity=".7" />

      <g transform="translate(0 10)">
        <circle cx="54" cy="98" r="22" fill="#e53935" />
        <path d="M108 76l24 44H84z" fill="#1e66f5" />
        <rect x="144" y="76" width="44" height="44" rx="8" fill="#f9c80e" />
        <circle cx="232" cy="98" r="22" fill="#2e9e44" />
        <rect x="266" y="74" width="48" height="48" rx="10" fill="none" stroke="#8e44ad" strokeWidth="5" strokeDasharray="9 7" />
        <text x="290" y="108" textAnchor="middle" fontFamily="Nunito, sans-serif" fontSize="34" fontWeight="800" fill="#8e44ad">?</text>
      </g>

      <path d="M60 152c34 16 72 16 104 0 28-14 62-14 96 0" stroke="#9bb7a8" strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray="2 10" />
      <circle cx="70" cy="46" r="3" fill="#f9c80e" />
      <circle cx="256" cy="42" r="2.4" fill="#e53935" opacity=".8" />
      <circle cx="290" cy="60" r="2" fill="#1e66f5" opacity=".8" />
    </svg>
  );
}

function OddOneArt({ u }: ArtProps) {
  const tiles = Array.from({ length: 6 }, (_, i) => ({ x: 56 + (i % 3) * 104, y: 62 + Math.floor(i / 3) * 76 }));
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Odd one out">
      <defs>
        <linearGradient id={`oo-bg-${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef2ff" />
          <stop offset="1" stopColor="#e7f7ea" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#oo-bg-${u})`} />
      <circle cx="284" cy="38" r="30" fill="#ffe6a8" opacity=".55" />
      <circle cx="34" cy="166" r="26" fill="#c9e7ff" opacity=".75" />
      {tiles.map((p, i) => (
        <g key={i}>
          <rect x={p.x - 27} y={p.y - 27} width="54" height="54" rx="12" fill="#fff" opacity=".85" />
          {i === 4
            ? <path d={`M${p.x} ${p.y - 18}l5.6 11.4 12.6 1.8-9.1 8.9 2.1 12.5L${p.x} ${p.y + 10.5}l-11.2 6.1 2.1-12.5-9.1-8.9 12.6-1.8z`} fill="#f4b400" stroke="#c98a00" strokeWidth="2" />
            : <circle cx={p.x} cy={p.y} r="17" fill="#4c8bf5" />}
        </g>
      ))}
    </svg>
  );
}

function CountArt({ u }: ArtProps) {
  const apples = [
    { x: 72, y: 88, r: 20 }, { x: 132, y: 62, r: 18 }, { x: 186, y: 96, r: 21 },
    { x: 108, y: 138, r: 19 }, { x: 224, y: 146, r: 17 },
  ];
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Count the apples">
      <defs>
        <linearGradient id={`co-bg-${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff4e0" />
          <stop offset="1" stopColor="#ffe8e1" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#co-bg-${u})`} />
      <circle cx="280" cy="156" r="34" fill="#d8efd9" opacity=".7" />
      <circle cx="34" cy="40" r="26" fill="#ffe6a8" opacity=".6" />
      {apples.map((a, i) => (
        <g key={i}>
          <path d={`M${a.x} ${a.y - a.r}q3-9 10-11`} stroke="#8a5a2b" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx={a.x + 10} cy={a.y - a.r - 6} rx="8" ry="5" fill="#3fa75c" transform={`rotate(-24 ${a.x + 10} ${a.y - a.r - 6})`} />
          <circle cx={a.x} cy={a.y} r={a.r} fill="#e8453c" />
          <circle cx={a.x - a.r * 0.35} cy={a.y - a.r * 0.35} r={a.r * 0.28} fill="#ff8d86" opacity=".7" />
        </g>
      ))}
      <circle cx="272" cy="52" r="30" fill="#fff" stroke="#f0c34d" strokeWidth="4" />
      <text x="272" y="64" textAnchor="middle" fontFamily="Nunito, sans-serif" fontSize="34" fontWeight="800" fill="#1e66f5">5</text>
    </svg>
  );
}

function OrderArt({ u }: ArtProps) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Numbers in order">
      <defs>
        <linearGradient id={`or-bg-${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef7ff" />
          <stop offset="1" stopColor="#f2ecff" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#or-bg-${u})`} />
      <circle cx="44" cy="42" r="28" fill="#ffe6a8" opacity=".55" />
      <circle cx="286" cy="162" r="30" fill="#d8efd9" opacity=".7" />
      {[1, 2, 3].map((n, i) => {
        const x = 48 + i * 78;
        const on = i === 0;
        return (
          <g key={n}>
            <rect x={x} y="66" width="62" height="62" rx="14" fill={on ? "#2e9e44" : "#fff"} stroke={on ? "#237a35" : "#c9d7e6"} strokeWidth="4" />
            <text x={x + 31} y="108" textAnchor="middle" fontFamily="Nunito, sans-serif" fontSize="34" fontWeight="800" fill={on ? "#fff" : "#1e66f5"}>{n}</text>
          </g>
        );
      })}
      <path d="M276 92h18m-7-7 7 7-7 7" stroke="#8e44ad" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x="160" y="164" textAnchor="middle" fontFamily="Nunito, sans-serif" fontSize="24" fontWeight="800" fill="#7a4bd0">1  2  3</text>
    </svg>
  );
}

function DominoArt({ u }: ArtProps) {
  const pip = (cx: number, cy: number, color: string) => (
    <circle cx={cx} cy={cy} r="4.2" fill={color} />
  );
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Dominoes on a table">
      <defs>
        <linearGradient id={`do-bg-${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6ecd6" />
          <stop offset="1" stopColor="#dfeee3" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#do-bg-${u})`} />
      <circle cx="276" cy="38" r="30" fill="#ffe6a8" opacity=".7" />
      <circle cx="38" cy="170" r="26" fill="#d8efd9" opacity=".85" />

      {/* The square play table */}
      <rect x="34" y="34" width="252" height="136" rx="24" fill="#fbf7eb" stroke="#d6c7a8" strokeWidth="4" />
      <path d="M118 46v112M202 46v112M46 102h228" stroke="#e7dcc4" strokeWidth="2" strokeDasharray="5 8" />

      {/* First domino: 6 | 3 */}
      <g transform="translate(112 102)">
        <rect x="-48" y="-27" width="96" height="54" rx="10" fill="#fffdf7" stroke="#1c2040" strokeWidth="4" />
        <path d="M0-27v54" stroke="#1c2040" strokeWidth="3" />
        {pip(-34, -17, "#7a7468")}
        {pip(-14, -17, "#7a7468")}
        {pip(-34, 0, "#7a7468")}
        {pip(-14, 0, "#7a7468")}
        {pip(-34, 17, "#7a7468")}
        {pip(-14, 17, "#7a7468")}
        {pip(16, -15, "#2f5d8a")}
        {pip(32, 0, "#2f5d8a")}
        {pip(16, 15, "#2f5d8a")}
      </g>

      {/* Second domino: 2 | 5 */}
      <g transform="translate(210 102)">
        <rect x="-48" y="-27" width="96" height="54" rx="10" fill="#fffdf7" stroke="#1c2040" strokeWidth="4" />
        <path d="M0-27v54" stroke="#1c2040" strokeWidth="3" />
        {pip(-32, -13, "#b84a39")}
        {pip(-14, 13, "#b84a39")}
        {pip(14, -17, "#2e6f5e")}
        {pip(34, -17, "#2e6f5e")}
        {pip(24, 0, "#2e6f5e")}
        {pip(14, 17, "#2e6f5e")}
        {pip(34, 17, "#2e6f5e")}
      </g>
    </svg>
  );
}

function WordArt({ u }: ArtProps) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Picture and word">
      <defs>
        <linearGradient id={`wo-bg-${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1f4" />
          <stop offset="1" stopColor="#e9f3ff" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#wo-bg-${u})`} />
      <circle cx="272" cy="40" r="30" fill="#ffe6a8" opacity=".65" />
      <circle cx="42" cy="162" r="26" fill="#d8efd9" opacity=".8" />
      <rect x="30" y="36" width="150" height="128" rx="16" fill="#fff" stroke="#d6c7a8" strokeWidth="4" />
      <g transform="translate(105 104)">
        <path d="M-34-26l10 22 22 3-16 16 4 23-20-11-20 11 4-23-16-16 22-3z" fill="#f2c14e" opacity=".25" />
        <circle cx="0" cy="2" r="30" fill="#f7b267" />
        <path d="M-30-16l-4-24 24 12zM30-16l4-24-24 12z" fill="#f7b267" />
        <path d="M-20-16l-2-14 14 8zM20-16l2-14-14 8z" fill="#f4845f" />
        <circle cx="-11" cy="-2" r="4" fill="#17324d" />
        <circle cx="11" cy="-2" r="4" fill="#17324d" />
        <path d="M-4 6q4 5 8 0" stroke="#17324d" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M-38 8h-16M-38 16h-14M38 8h16M38 16h14" stroke="#17324d" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g transform="translate(196 76)">
        <rect x="0" y="0" width="96" height="52" rx="14" fill="#1e66f5" />
        <path d="M18 52l-4 16 18-16z" fill="#1e66f5" />
        <text x="48" y="35" textAnchor="middle" fontFamily="Nunito, sans-serif" fontSize="24" fontWeight="800" fill="#fff">CAT</text>
      </g>
      <g transform="translate(202 140)">
        <rect x="0" y="0" width="84" height="34" rx="10" fill="#fff" stroke="#b9c9d8" strokeWidth="3" />
        <text x="42" y="24" textAnchor="middle" fontFamily="Nunito, sans-serif" fontSize="18" fontWeight="700" fill="#2e9e44">แมว</text>
      </g>
    </svg>
  );
}
