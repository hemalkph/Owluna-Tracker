"use client";

import { formatDateKey, isDateKey, painWord } from "@owluna/shared";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

export type PainDay = { date: string; pain: number | null };

const config = {
  pain: { label: "Pain", color: "var(--chart-1)" },
} satisfies ChartConfig;

const short = (d: string) =>
  formatDateKey(d, { day: "numeric", month: "short" });

/** Pain per day. Days with no shared score stay empty, so the line breaks instead of dropping to 0. */
export function PainChart({
  days,
  periods,
  dots,
}: {
  days: PainDay[];
  periods: { from: string; to: string }[];
  /** Larger dots over 30 days; smaller over 90, where they would crowd the line. */
  dots: boolean;
}) {
  return (
    <ChartContainer config={config} className="aspect-auto h-80 w-full">
      <LineChart
        data={days}
        margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
      >
        <CartesianGrid vertical={false} stroke="var(--border)" />
        {/* Period days as a quiet band behind the line. */}
        {periods.map((p) => (
          <ReferenceArea
            key={p.from}
            x1={p.from}
            x2={p.to}
            fill="var(--chart-2)"
            fillOpacity={0.7}
            ifOverflow="hidden"
          />
        ))}
        <XAxis
          dataKey="date"
          tickFormatter={short}
          tickLine={false}
          axisLine={false}
          minTickGap={40}
          tickMargin={10}
          tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
        />
        <YAxis
          domain={[0, 10]}
          ticks={[0, 5, 10]}
          tickLine={false}
          axisLine={false}
          width={40}
          tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
        />
        <ChartTooltip
          cursor={{ stroke: "var(--border)" }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => {
                const date = payload?.[0]?.payload?.date;
                if (typeof date !== "string" || !isDateKey(date)) return null;
                return formatDateKey(date, {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                });
              }}
              formatter={(value) => (
                <span className="text-foreground font-medium">
                  {value as number} · {painWord(value as number)}
                </span>
              )}
            />
          }
        />
        <Line
          dataKey="pain"
          type="monotone"
          stroke="var(--color-pain)"
          strokeWidth={2}
          // Every shared day gets a dot, so a day with no neighbours still shows.
          dot={{
            r: dots ? 3.5 : 2.5,
            fill: "var(--color-pain)",
            stroke: "var(--card)",
            strokeWidth: dots ? 2 : 1,
          }}
          activeDot={{ r: 6, stroke: "var(--card)", strokeWidth: 2 }}
          connectNulls={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
