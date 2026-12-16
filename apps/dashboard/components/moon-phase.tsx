/**
 * Owluna's signature: her cycle day drawn as the moon. Day 1 is a new moon, mid-cycle is full.
 * Used beside her name, at the ring's "today" mark and on the History period bands, nowhere else.
 */
export function MoonPhase({
  day,
  length,
  size = 16,
  className,
}: {
  day: number;
  length: number;
  size?: number;
  className?: string;
}) {
  const p = ((((day - 1) / length) % 1) + 1) % 1;
  const r = size / 2;
  const k = Math.cos(2 * Math.PI * p); // how far the shadow edge sits from the middle
  const waxing = p < 0.5;
  // Lit half on the right while waxing, the left while waning, closed by the shadow's ellipse.
  const edge = waxing ? 1 : 0;
  const terminator = waxing ? (k > 0 ? 0 : 1) : k > 0 ? 1 : 0;
  const lit = `M ${r} 0 A ${r} ${r} 0 0 ${edge} ${r} ${size} A ${Math.abs(k) * r} ${r} 0 0 ${terminator} ${r} 0 Z`;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <circle cx={r} cy={r} r={r} fill="currentColor" opacity={0.18} />
      <path d={lit} fill="currentColor" />
    </svg>
  );
}
