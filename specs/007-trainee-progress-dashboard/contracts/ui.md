# UI Contract: Progress Dashboard, Trainee List and Sidenav

Appearance is defined by the frames and the constitution's Design System (v1.4.0); this contract
fixes routes, structure, states, wording and the visual-check rules.

## Routes

| Path | Screen | Sidenav highlight | Who |
|---|---|---|---|
| `/programs`, `/programs/:id` | existing | Programs | any signed-in user |
| `/progress` | own dashboard | Progress | any signed-in user |
| `/trainees` | trainee list | Trainees | coaches (others are redirected to `/programs`) |
| `/trainees/:traineeId` | coach view of a trainee | Trainees | that trainee's coach; else "Trainee not found." |
| `/login`, `/signup` | existing, no sidenav | — | signed out |

Dashboard filters live in the query string (`exercise`, `by`, `from`, `to`, `range`) so reload
and Back keep them. Defaults: first exercise, Weekly, 12W.

## Shell

- ≥ 768 px: Sidenav rail (216 px, sticky full height) + content column. < 768 px: Mobile top bar
  (menu button, mark, "pwr-bldr", "/", section name) and a 280 px drawer over the scrim.
- Sidenav: brand, then links "Programs", "Progress", "Trainees" (coaches only), then the session
  bar (initials, handle, email, Log out). No workspace switcher (accepted difference).
- Drawer: opens from the menu button, traps focus, closes on Escape, scrim click or navigation,
  returns focus to the menu button. Menu button name: "Open navigation".
- R-13 notice: first element of the content column on program screens and on the coach view of a
  deleted trainee.

## Progress dashboard

Order as drawn: page header (title or `@handle` with "All trainees" in coach view; summary line
"{n} sessions · {c} of {p} sets completed · {from} – {to}"; Weight and Distance unit selects),
filters (Exercise select, Aggregate segmented Daily/Weekly/Monthly, From, To, Range segmented
4W/12W/6M/1Y/All), four stat tiles, "Estimated 1RM" chart, metric histogram with Metric menu,
"Set outcomes" and "Effort · RPE" side by side, breakdown table ("Week by week" / "Day by day" /
"Month by month").

- Changing From or To clears the Range selection; a quick range sets both.
- From ≥ To: field error "From must be before To" on From; results keep the last valid window.
- Empty window: "No sets logged in this window", "Pick a longer time window, or mark sets done in a
  program.", Secondary button "Show all time" (hidden when already All).
- No performed sets at all: same message, no button; Exercise select disabled.
- Missing values: "—".
- Bar tooltip appears on hover and on keyboard focus of the bar: "{PERIOD LABEL}", Volume (or
  chosen metric), vs previous, Sets.
- Mobile: one column; stat tiles 2 × 2 as drawn; table columns Period, Volume, vs previous,
  Est. 1RM only.
- Loading: skeleton of the drawn blocks in surface colours; error: friendly message
  (constitution UI errors).

## Trainee list

Header "Trainees", summary "{n} trainees · {m} trained this week"; segmented filter All / This
week / Inactive with counts; search "Search trainees" (handle or email, case ignored); table
Trainee (avatar, handle, pill "{p}% done" or "Inactive"), Email, Program, "Last session ↓"
(date line, time line). Rows open `/trainees/:id`. Mobile: one card per trainee with the same
fields. Empty: "No trainees yet", "Share a program with trainee permissions to start coaching.",
Primary "Go to programs". A search or filter with no match shows "No trainees match" with the
current search kept.

## Visual check (feature 007)

| Frame | Width | Data state |
|---|---|---|
| Trainee Dashboard | 1440 | `@trainee`'s own view, Bench Press, Weekly, Sep 28 – Dec 20, 2026 |
| Trainee Dashboard · Mobile | 390 | same |
| Trainee Dashboard · States | 1440 | daily 2-week, monthly 6-month, metric menu open, invalid window, empty window |
| Trainee list / · Mobile / · Empty | 1440 / 390 / 1440 | coach with 3 trainees; a user with none |
| Trainee dashboard · Coach view / · Mobile | 1440 / 390 | coach viewing `@trainee` |
| Sidenav — states | 216 | coach (with Trainees), personal (without) |
| Nav drawer · Mobile | 390 | drawer open |

Rules: 1 px on position, size, padding, gap, radius, border; exact colour and type style; element
order and visible wording; audit at 390–1920 px; Tab pass. Date fixed to 2026-12-20, time zone
UTC.

### Accepted differences

| Where | Difference | Reason | Status |
|---|---|---|---|
| Sidenav, every frame | No workspace switcher; links move up 70 px (switcher 54 + gap 16) | Not specified (spec Design Reference) | Accepted in spec |
| Breakdown table | Rows beyond the 5 drawn (7 more weeks in 12W) | FR-029 lists every period | Proposed, needs design owner |
| Any drawn number | Value differs where frame numbers contradict each other | Seed cannot satisfy all at once | Listed per number once found, needs design owner |
