import {
  addDays,
  careLabel,
  currentCycleDay,
  formatDateKey,
  formatDateRange,
  painWord,
  predictNextPeriod,
  toLocalDateKey,
  type PeriodEntry,
} from "@owluna/shared";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatTime } from "@/lib/format";
import { getConnection } from "@/lib/partner";
import { createClient } from "@/lib/supabase/server";

import { Loading } from "@/components/loading";

export default function OverviewPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const supabase = await createClient();
  const { connected, name } = await getConnection(supabase);

  if (!connected) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <CardTitle className="font-display text-2xl">
            Not connected yet
          </CardTitle>
          <CardDescription>
            Ask her for an invite code from the Owluna app, then enter it here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/connect">Enter invite code</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Her timezone is only shared with the cycle. Without it, a UTC window with a day of slack covers her "today".
  const utcToday = new Date().toISOString().slice(0, 10);
  const [periods, settings, logs, care] = await Promise.all([
    supabase.rpc("shared_periods"),
    supabase.rpc("shared_cycle_settings").maybeSingle(),
    supabase.rpc("shared_daily_logs", {
      from_date: addDays(utcToday, -60),
      to_date: addDays(utcToday, 1),
    }),
    supabase
      .from("care_requests")
      .select("id, kind, message, status, created_at")
      .neq("status", "resolved")
      .order("created_at", { ascending: false }),
  ]);

  const latestPain = (logs.data ?? []).findLast((d) => d.pain !== null);
  const openCare = care.data ?? [];

  return (
    <div className="grid gap-6">
      <h1 className="font-display text-3xl font-semibold">
        How {name} is doing
      </h1>
      <div className="grid gap-6 sm:grid-cols-2">
        <CycleCard
          entries={(periods.data ?? []).map((p) => ({
            startDate: p.start_date,
            endDate: p.end_date,
          }))}
          settings={settings.data}
        />
        <InfoCard title="Latest pain">
          {latestPain ? (
            <>
              <p className="font-display text-4xl font-semibold">
                {latestPain.pain}
                <span className="text-muted-foreground text-lg"> / 10</span>
              </p>
              <p>{painWord(latestPain.pain!)}</p>
              <p className="text-muted-foreground text-sm">
                {formatDateKey(latestPain.log_date, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </p>
            </>
          ) : (
            <NotShared />
          )}
        </InfoCard>
      </div>

      <InfoCard
        title="Care requests"
        description={openCare.length ? `${openCare.length} open` : undefined}
      >
        {care.error ? (
          <p className="text-muted-foreground">
            Couldn’t load requests. Refresh to try again.
          </p>
        ) : openCare.length ? (
          <ul className="grid gap-3">
            {openCare.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-4"
              >
                <div>
                  <p className="font-semibold">
                    {careLabel(r.kind, r.message)}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {formatTime(r.created_at)}
                  </p>
                </div>
                <Badge variant={r.status === "open" ? "default" : "secondary"}>
                  {r.status === "open" ? "New" : "On my way"}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Nothing open right now.</p>
        )}
      </InfoCard>
    </div>
  );
}

function CycleCard({
  entries,
  settings,
}: {
  entries: PeriodEntry[];
  settings: {
    timezone: string;
    cycle_length: number;
    period_length: number;
  } | null;
}) {
  if (!settings || !entries.length) {
    return (
      <InfoCard title="Cycle">
        <NotShared />
      </InfoCard>
    );
  }
  const today = toLocalDateKey(new Date(), settings.timezone);
  const day = currentCycleDay(entries, today);
  const prediction = predictNextPeriod(entries, {
    cycleLength: settings.cycle_length,
    periodLength: settings.period_length,
  });
  const late = prediction !== null && today > prediction.latest;

  return (
    <InfoCard title="Cycle">
      {day !== null && (
        <p className="font-display text-4xl font-semibold">
          <span className="text-muted-foreground text-lg">Day </span>
          {day}
        </p>
      )}
      {prediction && (
        <>
          <p>
            Estimate: {formatDateRange(prediction.earliest, prediction.latest)}
          </p>
          <p className="text-muted-foreground text-sm">
            Confidence: {prediction.confidence}
          </p>
          {late && (
            <p className="text-predicted text-sm">Late or not logged yet.</p>
          )}
        </>
      )}
    </InfoCard>
  );
}

function InfoCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="grid gap-1">{children}</CardContent>
    </Card>
  );
}

function NotShared() {
  return <p className="text-muted-foreground">Not shared</p>;
}
