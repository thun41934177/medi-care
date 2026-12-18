import { useId } from "react";

/**
 * A small painted portrait of Kumarn.
 *
 * It is shown the instant the Kumarn page opens, while the 12 MB 3D model is still
 * downloading/compiling, and it stays as the fallback if WebGL is not available.
 */
export default function KumarnPortrait({ className = "" }: { className?: string }) {
  const u = useId().replace(/:/g, "");
  const bg = `kp-bg-${u}`;
  const robe = `kp-robe-${u}`;
  const skin = `kp-skin-${u}`;
  return (
    <svg className={className} viewBox="0 0 200 220" role="img" aria-label="Kumarn">
      <defs>
        <radialGradient id={bg} cx="50%" cy="35%" r="68%">
          <stop offset="0" stopColor="#f6df8c" />
          <stop offset="58%" stopColor="#d8af3c" />
          <stop offset="100%" stopColor="#a47c1d" />
        </radialGradient>
        <linearGradient id={robe} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2d36c" />
          <stop offset="1" stopColor="#b8892a" />
        </linearGradient>
        <linearGradient id={skin} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe3c8" />
          <stop offset="1" stopColor="#f5bd93" />
        </linearGradient>
      </defs>

      {/* soft golden halo */}
      <circle cx="100" cy="110" r="92" fill={`url(#${bg})`} />
      <circle cx="100" cy="110" r="92" fill="none" stroke="#fff6d8" strokeWidth="3" opacity=".5" />
      <circle cx="162" cy="54" r="3" fill="#fff6d8" opacity=".85" />
      <circle cx="44" cy="70" r="2.2" fill="#fff6d8" opacity=".7" />
      <circle cx="150" cy="156" r="2.6" fill="#fff6d8" opacity=".6" />

      {/* robe and shoulders */}
      <path d="M30 220c2-45 31-68 70-68s68 23 70 68z" fill={`url(#${robe})`} />
      <path d="M100 154c-9 11-14 24-14 38l14 28 14-28c0-14-5-27-14-38z" fill="#f8e7b3" />
      <path d="M76 161c10 9 38 9 48 0" stroke="#9c741f" strokeWidth="5" fill="none" strokeLinecap="round" />

      {/* neck */}
      <rect x="88" y="136" width="24" height="28" rx="11" fill={`url(#${skin})`} />
      <path d="M88 145c8 6 16 6 24 0v9c-8 5-16 5-24 0z" fill="#e6a87e" opacity=".75" />

      {/* ears */}
      <ellipse cx="54" cy="104" rx="8" ry="12" fill={`url(#${skin})`} />
      <ellipse cx="146" cy="104" rx="8" ry="12" fill={`url(#${skin})`} />
      <circle cx="52" cy="117" r="3.2" fill="#e2c35a" />
      <circle cx="148" cy="117" r="3.2" fill="#e2c35a" />

      {/* face */}
      <ellipse cx="100" cy="101" rx="47" ry="50" fill={`url(#${skin})`} />

      {/* hair with the little Thai topknot */}
      <path d="M53 94c-2-33 18-55 47-55s49 22 47 55c-5-17-12-26-24-31-8-4-15-6-23-6s-15 2-23 6c-12 5-19 14-24 31z" fill="#33241b" />
      <path d="M54 90c-4 14-2 24 1 32 1-13 4-22 9-29z" fill="#33241b" />
      <path d="M146 90c4 14 2 24-1 32-1-13-4-22-9-29z" fill="#33241b" />
      <ellipse cx="100" cy="29" rx="11" ry="10" fill="#33241b" />
      <rect x="91" y="35" width="18" height="6" rx="3" fill="#e2c35a" />

      {/* eyebrows */}
      <path d="M70 83c6-4 14-4 20-1" stroke="#4a3226" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M110 82c6-3 14-3 20 1" stroke="#4a3226" strokeWidth="4" fill="none" strokeLinecap="round" />

      {/* big friendly eyes */}
      <ellipse cx="81" cy="103" rx="10.5" ry="12.5" fill="#fff" />
      <ellipse cx="119" cy="103" rx="10.5" ry="12.5" fill="#fff" />
      <circle cx="82" cy="104" r="6.6" fill="#3a2a21" />
      <circle cx="118" cy="104" r="6.6" fill="#3a2a21" />
      <circle cx="84.2" cy="101" r="2.3" fill="#fff" />
      <circle cx="120.2" cy="101" r="2.3" fill="#fff" />
      <circle cx="79.5" cy="107.5" r="1.2" fill="#fff" opacity=".7" />
      <circle cx="115.5" cy="107.5" r="1.2" fill="#fff" opacity=".7" />

      {/* nose and smile */}
      <path d="M100 111c-2 3-3 5-1 6" stroke="#d4946b" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M89 122c7 7 15 7 22 0" stroke="#a1473d" strokeWidth="4" fill="none" strokeLinecap="round" />

      {/* rosy cheeks */}
      <ellipse cx="67" cy="116" rx="8.5" ry="5" fill="#f69684" opacity=".5" />
      <ellipse cx="133" cy="116" rx="8.5" ry="5" fill="#f69684" opacity=".5" />
    </svg>
  );
}
