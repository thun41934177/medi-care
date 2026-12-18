/**
 * Kumarn mark: a Thai-style lotus with a rising flame (kanok-inspired petals).
 * One colour, so it works on light and dark backgrounds.
 */
export default function Logo({ size = 56, color = "#fff" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" fill={color}>
      {/* lotus petals, fanning from the base */}
      <path d="M32 56C25 42 23 24 32 4C41 24 39 42 32 56Z" opacity=".95" />
      <path d="M32 50C29.6 39 29.6 27 32 15C34.4 27 34.4 39 32 50Z" opacity=".45" />
      <path d="M32 56C29 38 25 24 21 11C15 27 17 41 32 56Z" opacity=".82" />
      <path d="M32 56C35 38 39 24 43 11C49 27 47 41 32 56Z" opacity=".82" />
      <path d="M32 56C27 48 18 38 10 24C9 40 16 50 32 56Z" opacity=".64" />
      <path d="M32 56C37 48 46 38 54 24C55 40 48 50 32 56Z" opacity=".64" />
      {/* base petal that ties the fan together */}
      <path d="M20 52C24 60 40 60 44 52C42 57 22 57 20 52Z" opacity=".9" />
    </svg>
  );
}
