/**
 * Vector Thai artwork for the start screen and Select Mode banner.
 * Everything is drawn in SVG/CSS, so it stays sharp on every screen and
 * replaces the old raster photos (hero.jpg / modes.jpg).
 */

function Prang({ id }: { id: string }) {
  return (
    <g id={id}>
      <path d="M-62 0 H62 L52 -30 H-52 Z" />
      <path d="M-46 -30 H46 L36 -58 H-36 Z" />
      <path d="M-32 -58 H32 L24 -90 H-24 Z" />
      <path d="M-20 -90 H20 L12 -190 H-12 Z" />
      <path d="M-12 -190 C-12 -230 -4 -262 0 -312 C4 -262 12 -230 12 -190 Z" />
      <path d="M0 -312 L-4 -340 L0 -362 L4 -340 Z" />
    </g>
  );
}

function Lotus({ x, y, scale = 1, petal }: { x: number; y: number; scale?: number; petal: string }) {
  const p = `url(#${petal})`;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="0" cy="14" rx="48" ry="10" fill="#0f5c43" opacity=".9" />
      <path d="M0 10 C-8 -8 -8 -28 0 -42 C8 -28 8 -8 0 10 Z" fill={p} />
      <path d="M0 10 C-16 -2 -28 -16 -30 -34 C-12 -30 -2 -14 0 10 Z" fill={p} opacity=".92" />
      <path d="M0 10 C16 -2 28 -16 30 -34 C12 -30 2 -14 0 10 Z" fill={p} opacity=".92" />
      <path d="M0 12 C-22 4 -38 -6 -44 -22 C-26 -22 -10 -10 0 12 Z" fill={p} opacity=".78" />
      <path d="M0 12 C22 4 38 -6 44 -22 C26 -22 10 -10 0 12 Z" fill={p} opacity=".78" />
      <circle cx="0" cy="-6" r="5" fill="#f3d98b" />
    </g>
  );
}

export function SplashArt() {
  return (
    <svg className="thai-splash-svg" viewBox="0 0 520 620" role="img" aria-label="Golden Thai temple by a lotus river at dusk">
      <defs>
        <linearGradient id="ta-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#12684c" />
          <stop offset=".42" stopColor="#0a4634" />
          <stop offset=".72" stopColor="#0a382b" />
          <stop offset="1" stopColor="#06251c" />
        </linearGradient>
        <radialGradient id="ta-glow" cx=".64" cy=".28" r=".58">
          <stop offset="0" stopColor="#f6dd8f" stopOpacity=".5" />
          <stop offset=".45" stopColor="#d9b342" stopOpacity=".16" />
          <stop offset="1" stopColor="#d9b342" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ta-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff5cf" />
          <stop offset="1" stopColor="#e0b84a" />
        </linearGradient>
        <linearGradient id="ta-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f9e7a6" />
          <stop offset=".5" stopColor="#d9b342" />
          <stop offset="1" stopColor="#9c7a1c" />
        </linearGradient>
        <linearGradient id="ta-temple" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7e2a0" />
          <stop offset=".5" stopColor="#cfa938" />
          <stop offset="1" stopColor="#7d6114" />
        </linearGradient>
        <linearGradient id="ta-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f5a44" />
          <stop offset="1" stopColor="#04231a" />
        </linearGradient>
        <linearGradient id="ta-petal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9ee" />
          <stop offset="1" stopColor="#e98fa5" />
        </linearGradient>
        <clipPath id="ta-clip">
          <rect x="0" y="0" width="520" height="620" rx="44" />
        </clipPath>
        <Prang id="ta-prang" />
      </defs>

      <g clipPath="url(#ta-clip)">
        <rect width="520" height="620" fill="url(#ta-sky)" />
        <rect width="520" height="620" fill="url(#ta-glow)" />

        {/* stars */}
        <g fill="#f9e7a6">
          <circle cx="70" cy="72" r="2.2" opacity=".8" />
          <circle cx="150" cy="42" r="1.6" opacity=".6" />
          <circle cx="440" cy="96" r="2" opacity=".7" />
          <circle cx="392" cy="50" r="1.4" opacity=".5" />
          <circle cx="60" cy="214" r="1.6" opacity=".55" />
          <circle cx="470" cy="188" r="1.8" opacity=".6" />
          <circle cx="250" cy="52" r="1.4" opacity=".5" />
        </g>

        {/* sun */}
        <circle cx="336" cy="176" r="112" fill="#f3d98b" opacity=".07" />
        <circle cx="336" cy="176" r="82" fill="#f3d98b" opacity=".11" />
        <circle cx="336" cy="176" r="56" fill="url(#ta-sun)" />

        {/* floating lanterns */}
        <g className="ta-float">
          <circle cx="104" cy="140" r="20" fill="#ffd97a" opacity=".16" />
          <ellipse cx="104" cy="140" rx="7" ry="9" fill="#ffe7a8" />
        </g>
        <g className="ta-float ta-d2">
          <circle cx="430" cy="272" r="17" fill="#ffd97a" opacity=".15" />
          <ellipse cx="430" cy="272" rx="6" ry="8" fill="#ffe7a8" />
        </g>
        <g className="ta-float ta-d3">
          <circle cx="198" cy="88" r="14" fill="#ffd97a" opacity=".13" />
          <ellipse cx="198" cy="88" rx="5" ry="6.5" fill="#ffe7a8" />
        </g>

        {/* distant hills */}
        <path d="M0 430 C70 392 130 402 190 424 C250 392 320 398 386 420 C438 396 486 398 520 412 L520 470 L0 470 Z" fill="#0c4a37" opacity=".92" />

        {/* temple glow + silhouettes */}
        <ellipse cx="260" cy="420" rx="190" ry="80" fill="#f3d98b" opacity=".1" />
        <g fill="url(#ta-temple)">
          <use href="#ta-prang" transform="translate(146 452) scale(.48)" opacity=".9" />
          <use href="#ta-prang" transform="translate(374 452) scale(.48)" opacity=".9" />
          <use href="#ta-prang" transform="translate(260 452)" />
        </g>
        {/* temple terraces */}
        <g fill="#0b3d2e" opacity=".55">
          <rect x="176" y="440" width="168" height="12" rx="4" />
        </g>
        <g fill="none" stroke="#fff0bd" strokeWidth="1.6" opacity=".35">
          <path d="M208 422 H312" />
          <path d="M222 392 H298" />
          <path d="M234 358 H286" />
          <path d="M246 264 H274" />
        </g>

        {/* water */}
        <rect x="0" y="452" width="520" height="168" fill="url(#ta-water)" />
        {/* reflection */}
        <g transform="translate(0 904) scale(1 -1)" opacity=".16" fill="url(#ta-temple)">
          <use href="#ta-prang" transform="translate(146 452) scale(.48)" />
          <use href="#ta-prang" transform="translate(374 452) scale(.48)" />
          <use href="#ta-prang" transform="translate(260 452)" />
        </g>
        {/* ripples */}
        <g fill="none" stroke="#e2c35a" strokeLinecap="round">
          <path d="M120 478 C160 472 200 484 240 478" strokeWidth="2" opacity=".35" />
          <path d="M280 490 C320 484 360 496 408 488" strokeWidth="2" opacity=".3" />
          <path d="M180 512 C212 507 244 517 280 511" strokeWidth="1.6" opacity=".22" />
          <path d="M316 530 C348 524 380 534 420 528" strokeWidth="1.6" opacity=".2" />
          <path d="M70 546 C108 540 146 550 190 544" strokeWidth="1.6" opacity=".2" />
        </g>

        {/* lotus flowers */}
        <Lotus x={104} y={566} scale={1} petal="ta-petal" />
        <Lotus x={428} y={586} scale={0.72} petal="ta-petal" />
        <Lotus x={236} y={598} scale={0.46} petal="ta-petal" />

        {/* inner gold frame */}
        <rect x="14" y="14" width="492" height="592" rx="34" fill="none" stroke="url(#ta-gold)" strokeWidth="1.6" opacity=".5" />
      </g>
    </svg>
  );
}

export function ModesArt() {
  return (
    <svg className="thai-modes-svg" viewBox="0 0 640 300" role="img" aria-label="Thai temple at sunrise by the river">
      <defs>
        <linearGradient id="ma-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#147354" />
          <stop offset=".55" stopColor="#0b4a36" />
          <stop offset="1" stopColor="#083024" />
        </linearGradient>
        <radialGradient id="ma-glow" cx=".76" cy=".26" r=".6">
          <stop offset="0" stopColor="#f6dd8f" stopOpacity=".5" />
          <stop offset=".5" stopColor="#d9b342" stopOpacity=".14" />
          <stop offset="1" stopColor="#d9b342" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ma-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff5cf" />
          <stop offset="1" stopColor="#e0b84a" />
        </linearGradient>
        <linearGradient id="ma-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f9e7a6" />
          <stop offset=".5" stopColor="#d9b342" />
          <stop offset="1" stopColor="#9c7a1c" />
        </linearGradient>
        <linearGradient id="ma-temple" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7e2a0" />
          <stop offset=".5" stopColor="#cfa938" />
          <stop offset="1" stopColor="#7d6114" />
        </linearGradient>
        <linearGradient id="ma-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f5a44" />
          <stop offset="1" stopColor="#04231a" />
        </linearGradient>
        <linearGradient id="ma-petal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9ee" />
          <stop offset="1" stopColor="#e98fa5" />
        </linearGradient>
        <clipPath id="ma-clip">
          <rect x="0" y="0" width="640" height="300" rx="26" />
        </clipPath>
        <Prang id="ma-prang" />
      </defs>

      <g clipPath="url(#ma-clip)">
        <rect width="640" height="300" fill="url(#ma-sky)" />
        <rect width="640" height="300" fill="url(#ma-glow)" />

        <g fill="#f9e7a6">
          <circle cx="88" cy="54" r="2" opacity=".7" />
          <circle cx="172" cy="34" r="1.5" opacity=".55" />
          <circle cx="300" cy="48" r="1.8" opacity=".6" />
          <circle cx="560" cy="40" r="1.5" opacity=".5" />
          <circle cx="364" cy="86" r="1.4" opacity=".5" />
        </g>

        <circle cx="502" cy="86" r="94" fill="#f3d98b" opacity=".08" />
        <circle cx="502" cy="86" r="66" fill="#f3d98b" opacity=".12" />
        <circle cx="502" cy="86" r="44" fill="url(#ma-sun)" />

        <g className="ta-float">
          <circle cx="150" cy="92" r="16" fill="#ffd97a" opacity=".15" />
          <ellipse cx="150" cy="92" rx="6" ry="8" fill="#ffe7a8" />
        </g>
        <g className="ta-float ta-d2">
          <circle cx="404" cy="64" r="13" fill="#ffd97a" opacity=".13" />
          <ellipse cx="404" cy="64" rx="5" ry="6.5" fill="#ffe7a8" />
        </g>

        <path d="M0 222 C80 190 160 200 240 216 C320 188 400 194 480 214 C540 196 600 196 640 206 L640 240 L0 240 Z" fill="#0c4a37" opacity=".92" />

        <ellipse cx="366" cy="206" rx="170" ry="64" fill="#f3d98b" opacity=".1" />
        <g fill="url(#ma-temple)">
          <use href="#ma-prang" transform="translate(276 220) scale(.4)" opacity=".9" />
          <use href="#ma-prang" transform="translate(456 220) scale(.4)" opacity=".9" />
          <use href="#ma-prang" transform="translate(366 220) scale(.62)" />
        </g>
        <g fill="#0b3d2e" opacity=".5">
          <rect x="306" y="212" width="120" height="9" rx="4" />
        </g>
        <g fill="none" stroke="#fff0bd" strokeWidth="1.3" opacity=".32">
          <path d="M330 200 H402" />
          <path d="M340 180 H392" />
          <path d="M348 160 H384" />
        </g>

        <rect x="0" y="220" width="640" height="80" fill="url(#ma-water)" />
        <g transform="translate(0 440) scale(1 -1)" opacity=".16" fill="url(#ma-temple)">
          <use href="#ma-prang" transform="translate(276 220) scale(.4)" />
          <use href="#ma-prang" transform="translate(456 220) scale(.4)" />
          <use href="#ma-prang" transform="translate(366 220) scale(.62)" />
        </g>
        <g fill="none" stroke="#e2c35a" strokeLinecap="round">
          <path d="M360 240 C392 235 424 245 460 239" strokeWidth="2" opacity=".35" />
          <path d="M470 258 C500 253 528 262 558 257" strokeWidth="1.6" opacity=".26" />
          <path d="M300 266 C332 261 362 270 398 265" strokeWidth="1.6" opacity=".22" />
        </g>

        <Lotus x={96} y={262} scale={0.68} petal="ma-petal" />
        <Lotus x={232} y={282} scale={0.42} petal="ma-petal" />
        <Lotus x={572} y={282} scale={0.52} petal="ma-petal" />

        <rect x="12" y="12" width="616" height="276" rx="20" fill="none" stroke="url(#ma-gold)" strokeWidth="1.6" opacity=".55" />
      </g>
    </svg>
  );
}
