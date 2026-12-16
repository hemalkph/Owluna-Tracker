# Owluna mobile design system

Choose System, Light or Dark in Settings → Appearance. System follows the phone. The preference stays on this device across launches. Import `type` and `useColors` from
`@/lib/theme`. The mobile palette lives in `mobileColors` in
[shared tokens](../../packages/shared/src/tokens.ts). The partner dashboard
keeps its own palette. Run `pnpm --filter @owluna/shared test` after changing
a color to check both themes.

## Color roles

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| Background | #F0F1F5 | #22242C | Screen and recessed controls |
| Surface | #F6F7FA | #2A2D36 | Raised panels and the dial face |
| Text | #292B34 | #FCF9FA | Titles, values and body |
| Muted | #5B6472 | #BFC4CF | Dates, supporting text and inactive icons |
| Primary | #E01472 | #FF88BD | Main action and selected tab |
| On primary | #FFFFFF | #381325 | Main action text and icon |
| Accent strong | #B8155C | #FFA7CE | Links, selected text and checks |
| Coral | #FF686F | #FF757D | Period segment |
| Accent | #FF85BC | #FF85BC | Elapsed days and meter fill |
| Blush | #FFC2DC | #FFB7D8 | Raised knob and softer end of the arc |

Use the deeper pink for white text in light mode. Reserve the brighter pink
and coral for graphics. Pair color with words, a check, or an outline.

## Depth

Light comes from the upper left. Apply one surface style to the element
that owns the radius. Give it space for the shadow and avoid clipping it
inside a parent with hidden overflow.

| Style from `useColors().depth` | Apply to |
| --- | --- |
| `raised` | Settings panels, note rows, calendar and dial face |
| `control` | Secondary buttons, steppers and inactive tabs |
| `inset` | Inputs, selected chips, tab rail and history tracks |
| `well` | Large recessed tracks on the cycle dial and pain meter |
| `action` | Primary button and active tab |
| `bead` | Dial marker and pain value |

Keep summaries flat with a divider. Use a raised surface when a group needs
separation or when an element can be pressed. Preserve visible text and
selection cues on platforms that draw simpler shadows.

## Typography and layout

Use Nunito Sans. Sizes and line heights are in logical pixels.

| Style | Weight | Size / line height | Use |
| --- | --- | --- | --- |
| Display | 800 | 34 / 42 | Screen heading |
| Hero | 700 | 64 / 72 | Cycle number, scaled to the dial |
| Title | 700 | 22 / 29 | Section heading |
| Headline | 700 | 17 / 24 | Action and prominent value |
| Body | 400 | 16 / 24 | Notes and editable text |
| Callout | 600 | 15 / 22 | Summary and chip labels |
| Footnote | 600 | 13 / 18 | Dates, hints and status |

Use the shared four-point spacing scale and 20-point screen gutters.
Use 12-point corners on inputs, 20 on cards and full rounding on buttons,
chips and tracks. Allow labels to wrap. Use Lucide icons with rounded
strokes and an accessible name for every icon-only control.

## Interaction rules

- The week begins Monday. Today is recessed. Past dates open their logs
  and future dates are disabled.
- The dial reads clockwise from the top. Coral shows the period and pink
  shows elapsed days after it. The marker stops after one turn. Keep the
  actual day number visible even when the estimated start has passed.
- The dial opens the full daily log. The pain meter opens a quick check-in
  sheet with the same Glide slider, step buttons, or optional Tap grid.
  A plus means unlogged. Zero is an explicit score. Only Save commits edits.
  Send only the date and pain when editing pain alone. Keep a previously
  queued full edit intact, including symptoms, flow and the private note.
- Keep the owl optional and nicknames stable until tapped. The owl's small
  envelope indicates an unread note. Only display a partner response after
  the request status changes on the server.
- A long press on a note or its heart action toggles a local favorite. Never
  copy the note body into preferences. Only display accessible, delivered notes.
- Comfort mode is an explicit, session-only choice. Keep pain logging and
  care requests close, reduce reflections, pause motion and haptics, and
  let her choose favorite activities and whether to show a favorite note.
- Daily reminders are off initially and run on the phone at local time.
  Keep the notification generic, cancel it on sign-out, and open Home.
- Period estimates include the date range. Calendar uses a dashed outline
  for estimates, filled days for periods and a solid outline for today.
- History starts with four completed cycles of 15–90 days and can expand to all valid cycles.
  Tap a row for exact dates and duration. Without a recorded end, the bar shows total length only.
- Label all four tabs and move the raised pink pill beneath the selected tab.
  Selected chips show a check without changing their footprint.

## Motion and accessibility

Use `SoftPress` for a 75 ms press and a spring release (stiffness 280,
damping 22). Use `useTravel` for the dial, calendar, navigation and sheets
(stiffness 260, damping 24). Keep travel short, shadows grounded, and
numbers stationary. A 350 ms fade softens changes between themes. `Reveal` moves
new content up seven points over 280 ms. Use it on a change of context,
such as a new month or onboarding step. `useMeter` moves the pain fill and
marker together over 330 ms. Avoid looping animations. Reduce Motion
replaces the press spring with opacity feedback and skips reveals and meter
travel. Keep the numeric pain score and the step buttons available.

Android versions below API 29 use borders in place of recessed shadows.
Before release, inspect the cycle dial, pain meter and bottom rail in
both themes on the target phone. Check the plus marker at the edge of
the dial, thumb legibility at 0 and 10, and the rail above system navigation.
