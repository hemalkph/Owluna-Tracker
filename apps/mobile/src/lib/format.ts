/** A note's delivery time in her timezone, e.g. "14 Dec, 21:05". */
export function formatNoteTime(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone }).format(
    new Date(iso),
  );
}
