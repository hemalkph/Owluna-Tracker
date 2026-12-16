"use client";

import Link from "next/link";

import { cn } from "@/lib/utils";

// Adapted from Beautiful UI's segmented control (beautifului.dev): equal segments and a
// thumb that slides with a CSS transform, restyled to Owluna's tokens.

type Option<T extends string> = { value: T; label: string; href?: string };

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly Option<T>[];
  value: T;
  onChange?: (v: T) => void;
  /** Read out to screen readers, e.g. "When to send". */
  label: string;
  className?: string;
}) {
  const index = options.findIndex((o) => o.value === value);
  const segment =
    "relative z-10 grid h-full place-items-center rounded-[8px] px-4 text-[13px] font-medium transition-colors duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "bg-muted relative inline-grid h-9 rounded-[10px] border p-0.5 select-none",
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
    >
      <span
        aria-hidden
        className="bg-card absolute inset-y-0.5 rounded-[8px] shadow-[0_1px_2px_rgb(0_0_0/0.08)] transition-transform duration-200 ease-owl"
        style={{
          width: `calc((100% - 4px) / ${options.length})`,
          left: 2,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((o) => {
        const on = o.value === value;
        const tone = on
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground";
        return o.href ? (
          <Link
            key={o.value}
            href={o.href}
            role="radio"
            aria-checked={on}
            scroll={false}
            className={cn(segment, tone)}
          >
            {o.label}
          </Link>
        ) : (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange?.(o.value)}
            className={cn(segment, tone)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
