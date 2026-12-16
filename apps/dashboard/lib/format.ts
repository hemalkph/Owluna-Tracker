/** Where the two of them live. Used for times that don't depend on her shared settings. */
export const HOME_TIMEZONE = "Asia/Colombo";

/** e.g. "14 Dec, 22:19" */
export function formatTime(iso: string, timeZone = HOME_TIMEZONE) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(iso));
}

const ago = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });

/** e.g. "12 minutes ago", "yesterday"; past a week it falls back to the date. */
export function formatAgo(iso: string, now = Date.now()) {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60_000);
  if (minutes > -1) return "just now";
  if (minutes > -60) return ago.format(minutes, "minute");
  if (minutes > -24 * 60) return ago.format(Math.round(minutes / 60), "hour");
  if (minutes > -7 * 24 * 60)
    return ago.format(Math.round(minutes / (24 * 60)), "day");
  return formatTime(iso);
}

/** Today as a page title, e.g. "Tuesday 16 December". */
export function formatToday(timeZone = HOME_TIMEZONE) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  }).format(new Date());
}

type NoteTimes = {
  deliver_at: string;
  read_at: string | null;
  cancelled_at: string | null;
};

/** Where a note stands for him, e.g. "Read 15 Dec, 13:16". */
export function noteStatus(n: NoteTimes, now = Date.now()) {
  if (n.cancelled_at) return { group: "cancelled", text: "Cancelled" } as const;
  if (new Date(n.deliver_at).getTime() > now)
    return {
      group: "scheduled",
      text: `Arrives ${formatTime(n.deliver_at)}`,
    } as const;
  return {
    group: "sent",
    text: n.read_at
      ? `Read ${formatTime(n.read_at)}`
      : `Delivered ${formatTime(n.deliver_at)}`,
  } as const;
}
