/** Words for a 0-10 pain score, shared by the app and the dashboard. */
export function painWord(n: number): string {
  return n === 0 ? 'No pain' : n <= 3 ? 'Mild' : n <= 6 ? 'Moderate' : n <= 9 ? 'Severe' : 'Worst';
}

/** Care request kinds in the order she sees them. Values match the care_requests check constraint. */
export const CARE_KINDS = [
  ['hug', 'Hug'],
  ['call', 'Call me'],
  ['talk', 'Talk'],
  ['chocolate', 'Chocolate'],
  ['unwell', 'Not feeling well'],
  ['space', 'Need space'],
  ['miss_you', 'Miss you'],
  ['time_together', 'Time together'],
] as const;

export type CareKind = (typeof CARE_KINDS)[number][0] | 'custom';

/** The label for a care request: her own words for a custom one. */
export function careLabel(kind: string, message: string | null): string {
  if (kind === 'custom') return message ?? 'Custom request';
  return CARE_KINDS.find(([value]) => value === kind)?.[1] ?? kind;
}
