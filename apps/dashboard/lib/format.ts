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
