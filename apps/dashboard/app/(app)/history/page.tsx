import {
  addDays,
  computeCycleStats,
  daysBetween,
  formatDateKey,
  painWord,
  toLocalDateKey,
} from "@owluna/shared";
import { Lock } from "lucide-react";
import { Suspense } from "react";

import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { HOME_TIMEZONE } from "@/lib/format";
import { connection } from "@/lib/her";
import { createClient } from "@/lib/supabase/server";

import { PainChart, type PainDay } from "./pain-chart";

const RANGES = [30, 90] as const;
// An unfinished period shows up to today, but never longer than the app allows a period to be.
const MAX_OPEN_DAYS = 15;

export default function HistoryPage({ searchParams }: PageProps<"/history">) {
  return (
    <Suspense fallback={<HistorySkeleton />}>
      <History searchParams={searchParams} />
    </Suspense>
  );
}

async function History({
  searchParams,
}: {
  searchParams: PageProps<"/history">["searchParams"];
}) {
  const range = (await searchParams).range === "30" ? 30 : 90;
  const supabase = await createClient();
  const { connected, name } = await connection();
  const title = `${name === "her" ? "Her" : `${name}’s`} history`;
  if (!connected)
    return (
      <>
        <PageHeader title={title} />
        <p className="text-muted-foreground">
          Connect with her first to see her history.
        </p>
      </>
    );

  const [settings, periods] = await Promise.all([
    supabase.rpc("shared_cycle_settings").maybeSingle(),
    supabase.rpc("shared_periods"),
  ]);
  const today = toLocalDateKey(
    new Date(),
    settings.data?.timezone ?? HOME_TIMEZONE,
  );
  const from = addDays(today, -(range - 1));
  const logs = await supabase.rpc("shared_daily_logs", {
    from_date: from,
    to_date: today,
  });

  const pain = new Map(
    (logs.data ?? [])
      .filter((d) => d.pain !== null)
      .map((d) => [d.log_date, d.pain!]),
  );
  const days: PainDay[] = Array.from({ length: range }, (_, i) => {
    const date = addDays(from, i);
    return { date, pain: pain.get(date) ?? null };
  });

  const oldestFirst = periods.data ?? [];
  const stats = computeCycleStats(
    oldestFirst.map((p) => ({ startDate: p.start_date, endDate: p.end_date })),
  );
  const rows = oldestFirst
    .map((p, i) => ({
      ...p,
      length: p.end_date ? daysBetween(p.start_date, p.end_date) + 1 : null,
      cycle: oldestFirst[i + 1]
        ? daysBetween(p.start_date, oldestFirst[i + 1].start_date)
        : null,
    }))
    .reverse();
  const bands = rows
    .map((p) => {
      const openEnd = addDays(p.start_date, MAX_OPEN_DAYS - 1);
      const end = p.end_date ?? (today < openEnd ? today : openEnd);
      return { from: p.start_date < from ? from : p.start_date, to: end };
    })
    .filter((b) => b.to >= from);

  return (
    <>
      <PageHeader
        title={title}
        description={`Pain per day, 0 to 10, over the last ${range} days`}
        action={
          <SegmentedControl
            label="Range"
            value={String(range)}
            options={RANGES.map((r) => ({
              value: String(r),
              label: `${r} days`,
              href: r === 90 ? "/history" : `/history?range=${r}`,
            }))}
          />
        }
      />

      <div className="grid gap-6">
        <Card>
          <CardContent className="grid gap-4">
            {pain.size ? (
              <>
                <PainChart days={days} periods={bands} dots={range === 30} />
                <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-[13px]">
                  <span className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="bg-primary h-0.5 w-4 rounded-full" /> Pain
                    </span>
                    {bands.length > 0 && (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="bg-period-tint size-3 rounded-[3px] border" /> Period
                      </span>
                    )}
                    <span>Gaps are days with nothing shared</span>
                  </span>
                </div>
                  <details className="text-[13px]">
                    <summary className="text-link cursor-pointer font-medium">
                      Show as a table
                    </summary>
                    <Table className="mt-3">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Day</TableHead>
                          <TableHead className="text-right">Pain</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {[...pain].reverse().map(([date, score]) => (
                          <TableRow key={date}>
                            <TableCell>
                              {formatDateKey(date, {
                                weekday: "short",
                                day: "numeric",
                                month: "short",
                              })}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {score} · {painWord(score)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </details>

              </>
            ) : (
              <NotShared>Her pain isn’t shared.</NotShared>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 sm:grid-cols-3">
          <Stat
            label="Average cycle"
            value={stats ? `${Math.round(stats.averageCycleLength)} days` : null}
          />
          <Stat
            label="Average period"
            value={
              stats?.averagePeriodLength
                ? `${Math.round(stats.averagePeriodLength)} days`
                : null
            }
          />
          <Stat
            label={`Days with pain shared`}
            value={pain.size ? `${pain.size} of ${range}` : null}
          />
        </div>

        <Card>
          <CardContent className="grid gap-3">
            <h2 className="text-lg font-medium">Periods</h2>
            {rows.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Started</TableHead>
                    <TableHead>Ended</TableHead>
                    <TableHead className="text-right">Length</TableHead>
                    <TableHead className="text-right">Cycle</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => (
                    <TableRow key={p.start_date}>
                      <TableCell>{longDate(p.start_date)}</TableCell>
                      <TableCell className={p.end_date ? undefined : "text-muted-foreground"}>
                        {p.end_date ? longDate(p.end_date) : "Still going"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {p.length ? `${p.length} days` : "–"}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-right tabular-nums">
                        {p.cycle ? `${p.cycle} days` : "–"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <NotShared>Her cycle isn’t shared.</NotShared>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

const longDate = (d: string) =>
  formatDateKey(d, { day: "numeric", month: "short", year: "numeric" });

function Stat({ label, value }: { label: string; value: string | null }) {
  return (
    <Card size="sm">
      <CardContent className="grid gap-1">
        <p className="text-muted-foreground text-[13px]">{label}</p>
        <p className="text-[28px] leading-tight font-medium tabular-nums">
          {value ?? <span className="text-muted-foreground text-base font-normal">Not shared</span>}
        </p>
      </CardContent>
    </Card>
  );
}

function NotShared({ children }: { children: string }) {
  return (
    <p className="text-muted-foreground flex items-center gap-3">
      <Lock className="size-[18px] shrink-0" strokeWidth={1.5} />
      {children} She can turn it on in her app’s Sharing settings.
    </p>
  );
}

function HistorySkeleton() {
  return (
    <>
      <div className="mb-8 grid gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid gap-6">
        <Skeleton className="h-[400px] rounded-xl" />
        <div className="grid gap-6 sm:grid-cols-3">
          <Skeleton className="h-[92px] rounded-xl" />
          <Skeleton className="h-[92px] rounded-xl" />
          <Skeleton className="h-[92px] rounded-xl" />
        </div>
      </div>
    </>
  );
}
