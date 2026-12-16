import {
  currentCycleDay,
  daysBetween,
  predictNextPeriod,
  toLocalDateKey,
  type PeriodEntry,
} from "@owluna/shared";
import { cache } from "react";

import { HOME_TIMEZONE } from "@/lib/format";
import { getConnection } from "@/lib/partner";
import { createClient } from "@/lib/supabase/server";

// Each loader runs once per request, so the shell and the page can both ask for it.

export const connection = cache(async () =>
  getConnection(await createClient()),
);

/** Her cycle as she shares it, or null when cycle sharing is off. */
export const sharedCycle = cache(async () => {
  const supabase = await createClient();
  const [periods, settings] = await Promise.all([
    supabase.rpc("shared_periods"),
    supabase.rpc("shared_cycle_settings").maybeSingle(),
  ]);
  const entries: PeriodEntry[] = (periods.data ?? []).map((p) => ({
    startDate: p.start_date,
    endDate: p.end_date,
  }));
  if (!settings.data || !entries.length) return null;

  const { timezone, cycle_length, period_length } = settings.data;
  const today = toLocalDateKey(new Date(), timezone);
  const prediction = predictNextPeriod(entries, {
    cycleLength: cycle_length,
    periodLength: period_length,
  });
  const latest = entries.reduce((a, b) => (b.startDate > a.startDate ? b : a));
  return {
    entries,
    timezone,
    today,
    day: currentCycleDay(entries, today),
    // The ring is as long as the estimate, so the day and the next-period date agree.
    length: prediction
      ? daysBetween(latest.startDate, prediction.nextStart)
      : cycle_length,
    latest,
    periodLength: period_length,
    prediction,
  };
});

export const openRequestCount = cache(async () => {
  const supabase = await createClient();
  const { count } = await supabase
    .from("care_requests")
    .select("id", { count: "exact", head: true })
    .eq("status", "open");
  return count ?? 0;
});

/** Her timezone when she shares her cycle, otherwise home. */
export async function herTimezone() {
  return (await sharedCycle())?.timezone ?? HOME_TIMEZONE;
}
