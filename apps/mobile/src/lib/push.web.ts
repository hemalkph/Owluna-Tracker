// The web preview has no push notifications. These match push.ts so the layout needs no checks.
export async function registerForPush() {}

export function useOpenNotesOnTap(_enabled: boolean) {}

export async function reminderHour(): Promise<number | null> {
  return null;
}
export async function setReminder(_hour: number | null) {}

export async function scheduledFollowUp(): Promise<{ id: string; due: number } | null> {
  return null;
}
export async function cancelFollowUp() {}
export async function scheduleFollowUp(_id: string, _due: number) {}
