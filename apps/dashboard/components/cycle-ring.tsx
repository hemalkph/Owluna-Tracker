import type { CSSProperties } from "react";

import { MoonPhase } from "@/components/moon-phase";
import { NumberTicker } from "@/components/ui/number-ticker";

const SIZE = 280;
const STROKE = 20;
const R = (SIZE - STROKE) / 2 - 10;
const C = 2 * Math.PI * R;
const CENTER = SIZE / 2;

/**
 * Her cycle as a ring, the web twin of the dial in her app: period days in coral, the rest of
 * the cycle so far in pink, the window for the next start as a thin outer arc. Fractions run clockwise
 * from the top, where the next period begins.
 */
export function CycleRing({
  day,
  length,
  periodDays,
  estimate,
}: {
  day: number;
  length: number;
  periodDays: number;
  /** Fractions of the cycle where the estimate window starts and ends. */
  estimate: [number, number] | null;
}) {
  const progress = Math.min(day / length, 1);
  const period = Math.min(periodDays / length, progress);
  // Round caps reach past each end, so leave their width free where the colours meet.
  const gap = (STROKE * 0.9) / C;
  const marker = Math.min((day - 0.5) / length, 1);
  const angle = 2 * Math.PI * marker - Math.PI / 2;

  return (
    <div
      className="relative mx-auto shrink-0"
      style={{ width: SIZE, height: SIZE }}
      role="img"
      aria-label={`Cycle day ${day} of about ${length}`}
    >
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0">
        <defs>
          <linearGradient id="ring-period" x1="1" y1="0" x2="0.6" y2="1">
            <stop offset="0%" stopColor="var(--ow-coral)" />
            <stop offset="100%" stopColor="var(--ow-primary)" />
          </linearGradient>
          <linearGradient id="ring-cycle" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--ow-blush)" />
            <stop offset="100%" stopColor="var(--ow-accent)" />
          </linearGradient>
        </defs>
        <circle
          cx={CENTER}
          cy={CENTER}
          r={R}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={STROKE}
        />
        {estimate && (
          <Arc
            from={estimate[0]}
            to={estimate[1]}
            radius={R + STROKE / 2 + 7}
            stroke="var(--ow-predicted)"
            width={3}
          />
        )}
        <Arc
          from={0}
          to={Math.max(0.002, period - gap)}
          stroke="url(#ring-period)"
        />
        {progress > period + gap && (
          <Arc from={period + gap} to={progress} stroke="url(#ring-cycle)" />
        )}
      </svg>

      {/* Today: her moon, riding on the ring. */}
      <span
        className="bg-card text-primary absolute grid size-9 -translate-1/2 place-items-center rounded-full border shadow-[0_2px_8px_rgb(0_0_0/0.12)]"
        style={{
          left: CENTER + R * Math.cos(angle),
          top: CENTER + R * Math.sin(angle),
        }}
      >
        <MoonPhase day={day} length={length} size={18} />
      </span>

      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="text-muted-foreground text-[13px]">Cycle day</span>
        <NumberTicker
          value={day}
          startValue={Math.max(1, day - 6)}
          className="text-[64px] leading-none font-medium tracking-tight"
        />
        <span className="text-muted-foreground mt-1 text-[13px] tabular-nums">
          of about {length}
        </span>
      </div>
    </div>
  );
}

function Arc({
  from,
  to,
  stroke,
  radius = R,
  width = STROKE,
}: {
  from: number;
  to: number;
  stroke: string;
  radius?: number;
  width?: number;
}) {
  const circumference = 2 * Math.PI * radius;
  const length = Math.max(0, to - from) * circumference;
  return (
    <circle
      cx={CENTER}
      cy={CENTER}
      r={radius}
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeDasharray={`${length} ${circumference}`}
      transform={`rotate(${360 * from - 90} ${CENTER} ${CENTER})`}
      className="ring-draw"
      style={{ "--ring-length": `${length}` } as CSSProperties}
    />
  );
}
