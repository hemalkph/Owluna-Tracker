import {
  addDays,
  daysBetween,
  formatDateRange,
  painWord,
  formatDateKey,
  toLocalDateKey,
} from "@owluna/shared";
import { Suspense } from "react";

import { Loading } from "@/components/loading";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { HOME_TIMEZONE } from "@/lib/format";
import { getConnection } from "@/lib/partner";
import { createClient } from "@/lib/supabase/server";

import { PainChart, type PainDay } from "./pain-chart";

const DAYS = 90;
// An unfinished period shows up to today, but never longer than the app allows a period to be.
const MAX_OPEN_DAYS = 15;

export default function HistoryPage() {
  return (
    <Suspense fallback={<Loading />}>
      <History />
    </Suspense>
  );
}

async function History() {
  const supabase = await createClient();
  const { connected, name } = await getConnection(supabase);
  if (!connected)
    return (
      <p className="text-muted-foreground">
        Connect with her first to see her history.
      </p>
    );

  const [settings, periods] = await Promise.all([
    supabase.rpc("shared_cycle_settings").maybeSingle(),
    supabase.rpc("shared_periods"),
  ]);
  const today = toLocalDateKey(
    new Date(),
    settings.data?.timezone ?? HOME_TIMEZONE,
  );
  const from = addDays(today, -(DAYS - 1));
  const logs = await supabase.rpc("shared_daily_logs", {
    from_date: from,
    to_date: today,
  });

  const pain = new Map(
    (logs.data ?? [])
      .filter((d) => d.pain !== null)
      .map((d) => [d.log_date, d.pain!]),
  );
  const days: PainDay[] = Array.from({ length: DAYS }, (_, i) => {
    const date = addDays(from, i);
    return { date, pain: pain.get(date) ?? null };
  });

  const allPeriods = [...(periods.data ?? [])].reverse(); // newest first
  const bands = allPeriods
    .map((p) => {
      const openEnd = addDays(p.start_date, MAX_OPEN_DAYS - 1);
      const end = p.end_date ?? (today < openEnd ? today : openEnd);
      return { from: p.start_date < from ? from : p.start_date, to: end };
    })
    .filter((b) => b.to >= from);

  return (
    <div className="grid gap-6">
      <h1 className="font-display text-3xl font-semibold">
        {name === "her" ? "Her" : `${name}’s`} history
      </h1>

      <Card>
        <CardHeader>
          <CardTitle>Pain per day</CardTitle>
          <CardDescription>
            Last {DAYS} days, 0 to 10. Gaps are days with nothing shared.
            {bands.length > 0 && " Shaded days are her period."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pain.size ? (
            <>
              <PainChart days={days} periods={bands} />
              <details className="mt-4">
                <summary className="text-link cursor-pointer text-sm">
                  Show as a table
                </summary>
                <Table className="mt-2">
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
                        <TableCell className="text-right">
                          {score} · {painWord(score)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </details>
            </>
          ) : (
            <p className="text-muted-foreground">Not shared</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Periods</CardTitle>
        </CardHeader>
        <CardContent>
          {allPeriods.length ? (
            <ul className="divide-y">
              {allPeriods.map((p) => (
                <li
                  key={p.start_date}
                  className="flex justify-between gap-4 py-3"
                >
                  <span>
                    {p.end_date
                      ? formatDateRange(p.start_date, p.end_date)
                      : `Started ${formatDateKey(p.start_date, { day: "numeric", month: "short" })}`}
                    <span className="text-muted-foreground">
                      {" "}
                      {p.start_date.slice(0, 4)}
                    </span>
                  </span>
                  <span className="text-muted-foreground">
                    {p.end_date
                      ? `${daysBetween(p.start_date, p.end_date) + 1} days`
                      : "Still going"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">Not shared</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
