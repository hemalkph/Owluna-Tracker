# Owluna · Phases 4 and 5

## Goal

Make it easy to remember how pain changed during the day, which activities felt helpful, and when a simpler screen might be welcome. She controls what she records and when the app offers suggestions. No external model, paid inference, new backend table or background health upload is needed.

## Phase 4 · Record and review

1. Keep the full daily log, sharing permissions and offline queue intact. The existing Home quick save updates the daily score as before and records a timestamp locally. Give the private journal its own phone-only check-in for scores and optional location, sensation, impact and activity.
2. Separate journal storage by signed-in user. Use Owluna’s encrypted device store on native, and memory only in web preview. Carry the calendar date and time zone at the moment of logging. Treat zero as an explicit score and gaps as missing data.
3. Link one optional follow-up to each activity. Capture an explicit Better, Same or Worse response and an optional second score. Keep an unfinished follow-up available after reopening. Allow skipping, individual deletion and confirmed local reset.
4. Show a seven-day peak chart, dated entries and before/after values. Never fabricate timestamps from previous synced days.

## Phase 5 · Learn locally

1. Compare like days across completed cycles. Consider at most the six most recent valid cycles. Compare daily peaks on days one and two only when both days have scores in at least three completed cycles. Require agreement in at least two thirds of the measured pairs. Show the actual denominator, avoid forecasts and skip ambiguous gaps.
2. Rank favorite activities by (Better + 1) / (total + 2) using only explicit ratings. Smooth sparse results and require at least three ratings and a majority of Better responses before recommending. Never infer effectiveness from a score change alone.
3. Offer a quieter Home when the most recent score is under two hours old and meets her threshold. Default to 7 out of 10, adjustable from 5 to 10. A dismissal lasts for that reading in the current session. Let her turn personalization off. A threshold is a display preference, never a medical cutoff.
4. Offer a quiet, one-time follow-up in 30 minutes only when requested. One pending reminder can be replaced, canceled or cleared by rating or skipping. Use a generic notification, suppress stale reminders and leave ordinary daily reminders independent.

## Verification checklist

- Exercise empty history, several check-ins on one date, midnight, zero, sparse and repeated observations, ties, missed periods, and opt-out.
- Check that private saves do not write to the daily log or the offline queue. Test the existing daily path separately.
- Check light, dark, reduced motion, small screens, reminder cancellation, deletion and account isolation. Validate both the pure logic and the mobile build.

## Validation on 16 December 2026

- The mobile and shared type checks, mobile lint, 99 shared tests, and Android and web bundle exports passed.
- An isolated Pixel 7 emulator with sample data retained a pending check-in and scheduled reminder across a restart into dark mode. Saving a follow-up from 4/10 to 2/10 removed the scheduled Android alarm. The activity and before/after values appeared in history.
- The web preview used local fixtures. At 390 and 320 pixels wide the walkthrough covered private saves, three ratings, retrying a suggestion, skipping a follow-up, deleting and resetting. No API requests occurred during that journal flow. A separate Home quick save wrote one daily score and offered Comfort mode. Web journal data clears on reload.
- Release checks still include switching accounts on one phone, confirming delivery and tap routing after the full 30 minutes, and inspecting light and dark mode on her physical device.
