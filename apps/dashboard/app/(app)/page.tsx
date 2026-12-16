import {
  addDays,
  careLabel,
  daysBetween,
  formatDateKey,
  formatDateRange,
  painWord,
} from "@owluna/shared";
import { ArrowRight, Lock } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { CareList } from "@/components/care-list";
import { CycleRing } from "@/components/cycle-ring";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { NumberTicker } from "@/components/ui/number-ticker";
import { Skeleton } from "@/components/ui/skeleton";
import { formatAgo, formatToday, noteStatus } from "@/lib/format";
import { connection, herTimezone, sharedCycle } from "@/lib/her";
import { createClient } from "@/lib/supabase/server";

export default function OverviewPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const supabase = await createClient();
  const [{ connected, name }, cycle, timezone] = await Promise.all([
    connection(),
    sharedCycle(),
    herTimezone(),
  ]);
  const her = name === "her" ? "She" : name;

  if (!connected) {
    return (
      <>
        <PageHeader title={formatToday()} />
        <Card className="max-w-lg">
          <CardContent className="grid gap-4">
            <p className="text-lg font-medium">Not connected yet</p>
            <p className="text-muted-foreground">
              Ask her for an invite code from the Owluna app, then enter it
              here.
            </p>
            <Button asChild className="w-fit">
              <Link href="/connect">Enter invite code</Link>
            </Button>
          </CardContent>
        </Card>
      </>
    );
  }

  // Her timezone is only shared with the cycle. Without it, a UTC window with a day of slack covers her "today".
  const utcToday = new Date().toISOString().slice(0, 10);
  const [logs, care, notes] = await Promise.all([
    supabase.rpc("shared_daily_logs", {
      from_date: addDays(utcToday, -60),
      to_date: addDays(utcToday, 1),
    }),
    supabase
      .from("care_requests")
      .select("id, kind, message, status, created_at")
      .neq("status", "resolved")
      .order("created_at", { ascending: false }),
    supabase
      .from("love_notes")
      .select("body, deliver_at, read_at")
      .is("cancelled_at", null)
      .order("deliver_at", { ascending: false })
      .limit(1),
  ]);

  const latestPain = (logs.data ?? []).findLast((d) => d.pain !== null);
  const openCare = (care.data ?? []).map((r) => ({
    id: r.id,
    label: `${her} asked: ${careLabel(r.kind, r.message)}`,
    status: r.status,
    when: formatAgo(r.created_at),
  }));
  const lastNote = notes.data?.[0];
  const nothingShared = !cycle && !latestPain;

  return (
    <>
      <PageHeader
        title={formatToday(timezone)}
        description={`How ${name === "her" ? "she" : name} is doing`}
      />

      <div className="grid gap-6">
        {openCare.length > 0 && <CareList requests={openCare} name={name} urgentOnly />}

        {nothingShared ? (
          <Card>
            <CardContent className="flex items-start gap-4">
              <Lock className="text-muted-foreground mt-0.5 size-[18px] shrink-0" strokeWidth={1.5} />
              <div className="grid gap-1">
                <p className="font-medium">Nothing shared yet</p>
                <p className="text-muted-foreground">
                  {her} hasn’t shared her cycle or pain. She can turn sharing on
                  in her app under Settings, then Sharing.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardContent>
                {cycle?.day ? (
                  <CycleSection cycle={cycle} />
                ) : (
                  <NotShared what="Her cycle" her={her} />
                )}
              </CardContent>
            </Card>

            <div className="grid content-start gap-6">
              <Card>
                <CardContent className="grid gap-1">
                  <p className="text-muted-foreground text-[13px]">Latest pain</p>
                  {latestPain?.pain != null ? (
                    <>
                      <p className="flex items-baseline gap-1.5">
                        <NumberTicker
                          value={latestPain.pain}
                          className="text-[40px] leading-none font-medium"
                        />
                        <span className="text-muted-foreground">/ 10</span>
                      </p>
                      <p className="mt-1">{painWord(latestPain.pain)}</p>
                      <p className="text-muted-foreground text-[13px]">
                        {formatDateKey(latestPain.log_date, {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                        })}
                      </p>
                      <Link
                        href="/history"
                        className="text-link mt-3 inline-flex w-fit items-center gap-1 text-sm font-medium hover:underline"
                      >
                        See the last 90 days
                        <ArrowRight className="size-4" strokeWidth={1.5} />
                      </Link>
                    </>
                  ) : (
                    <NotShared what="Her pain" her={her} compact />
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent className="grid gap-1">
                  <p className="text-muted-foreground text-[13px]">Your last note</p>
                  {lastNote ? (
                    <>
                      <p className="line-clamp-2">{lastNote.body}</p>
                      <p className="text-muted-foreground text-[13px]">
                        {noteStatus({ ...lastNote, cancelled_at: null }).text}
                      </p>
                    </>
                  ) : (
                    <p className="text-muted-foreground">None yet</p>
                  )}
                  <Button asChild variant="outline" className="mt-3 w-fit">
                    <Link href="/notes">Write a note</Link>
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

type Cycle = NonNullable<Awaited<ReturnType<typeof sharedCycle>>>;

function CycleSection({ cycle }: { cycle: Cycle }) {
  const { day, length, latest, today, prediction, periodLength } = cycle;
  const periodDays = latest.endDate
    ? daysBetween(latest.startDate, latest.endDate) + 1
    : Math.min(day!, periodLength);
  const estimate: [number, number] | null = prediction
    ? [
        daysBetween(latest.startDate, prediction.earliest) / length,
        (daysBetween(latest.startDate, prediction.latest) + 1) / length,
      ]
    : null;
  const until = prediction ? daysBetween(today, prediction.earliest) : null;
  const late = prediction !== null && today > prediction.latest;

  return (
    <div className="flex flex-col items-center gap-8 sm:flex-row sm:gap-12">
      <CycleRing
        day={day!}
        length={length}
        periodDays={periodDays}
        estimate={estimate}
      />
      <dl className="grid w-full gap-6 sm:w-auto">
        <div className="grid gap-1">
          <dt className="text-muted-foreground text-[13px]">Next period</dt>
          <dd className="text-[28px] leading-tight font-medium tabular-nums">
            {late
              ? "Late or not logged"
              : until !== null && until > 0
                ? `In ${until} ${until === 1 ? "day" : "days"}`
                : "Any day now"}
          </dd>
          {prediction && (
            <dd className="text-muted-foreground">
              Estimate {formatDateRange(prediction.earliest, prediction.latest)}
              {" · "}
              {prediction.confidence} confidence
            </dd>
          )}
        </div>
        <div className="grid gap-1">
          <dt className="text-muted-foreground text-[13px]">Last period</dt>
          <dd>
            {latest.endDate
              ? `${formatDateRange(latest.startDate, latest.endDate)} · ${periodDays} days`
              : `Started ${formatDateKey(latest.startDate, { day: "numeric", month: "short" })} · still going`}
          </dd>
        </div>
        <Legend />
      </dl>
    </div>
  );
}

function Legend() {
  return (
    <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
      <span className="inline-flex items-center gap-1.5">
        <span className="bg-coral size-2 rounded-full" /> Period
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="bg-blush size-2 rounded-full" /> Cycle so far
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="bg-predicted size-2 rounded-full" /> Estimate
      </span>
    </div>
  );
}

function NotShared({
  what,
  her,
  compact = false,
}: {
  what: string;
  her: string;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "grid gap-1 pt-1" : "flex items-start gap-4"}>
      {!compact && (
        <Lock className="text-muted-foreground mt-0.5 size-[18px] shrink-0" strokeWidth={1.5} />
      )}
      <p className="text-muted-foreground">
        {what} isn’t shared. {her} can turn it on in her app’s Sharing settings.
      </p>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <>
      <div className="mb-8 grid gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-[328px] rounded-xl lg:col-span-2" />
        <div className="grid gap-6">
          <Skeleton className="h-[188px] rounded-xl" />
          <Skeleton className="h-[164px] rounded-xl" />
        </div>
      </div>
    </>
  );
}
