# Data Model: Programs UX Redesign — Program List and Program Detail

Feature: [spec.md](./spec.md) · Research: [research.md](./research.md)

**No database change.** `prisma/schema.prisma` and its migrations are untouched. Program, Week, Day, Block, Exercise, Set, Column, Share and history keep their 001–004 definitions. This feature adds one naming rule on copy, a set of theme tokens, view state that never leaves the browser, and derived values computed from data the client already has.

## 1. Program name on copy (server, persisted)

| Field | Rule | Source |
|---|---|---|
| `Program.name` of a copy made by `POST /programs/:id/copy` | `copyName(source.name)` = source name + `" (copy)"`; when longer than 100 characters, the source name is cut from the end (and trailing spaces removed) so the result is exactly ≤ 100 | FR-015a, FR-015b, `programName` max 100 |
| `Program.name` of a coached copy made by a trainee share | Unchanged: keeps the source name | spec "Changes to 001–004" |

- The copy is owned by the caller with full permissions and starts its own history (003, R-07, R-08). Its first history entry's hash covers the new name.
- Permission: only roles in `CAN_COPY` (`OWNER`, `FULL`, `VIEW_COPY`) may copy; `TRAINEE` gets 403 (unchanged, R-04).

## 2. Day type (existing, behavior confirmed)

| Field | Values | Transition | Rule |
|---|---|---|---|
| `Day.type` | `TRAINING`, `REST` | TRAINING → REST, REST → TRAINING | Editing draft only (`setDayType` action). TRAINING → REST removes the day's blocks after confirmation when it has any. Position and weekday are kept. Applied on Save as one history entry; dropped on Discard (FR-019b, R-08). |

Already implemented by the draft reducer and `DayCard`; this feature restyles it.

## 3. Theme tokens (web, static)

| Token | Value | Used for |
|---|---|---|
| `background` | `#06080A` | page |
| `surface` | `#0A2233` | sections, rows, dialogs |
| `surface-raised` | `#0C3046` | secondary buttons, menus, pending pill, rounding pill |
| `surface-sunken` | `#08151F` | top bar, table header, inputs, dialog footer |
| `text` | `#F4F5F7` | body text |
| `text-muted` | `#B4BBC4` | summaries, labels, placeholders |
| `border` | `#0F405E` | all 1 px borders |
| `primary` / `focus` / `success` | `#0FBF9B` | primary buttons, focus ring, Completed |
| `primary-hover` | `#6ED0B4` | primary hover |
| `on-primary` | `#06080A` | text on primary |
| `secondary` | `#0F6A64` | secondary accents |
| `accent` | `#0F405E` | accent |
| `success-subtle` | `#0FBF9B24` | Completed pill fill |
| `warning` | `#E0A23C` | Attempted, Failure reason |
| `warning-subtle` | `#E0A23C29` | Attempted pill fill |
| `danger` | `#E0505E` | destructive actions, errors |
| `danger-subtle` | `#E0505E29` | Danger button, error cell fill |
| `info` | `#41AAEF` | informational notes |

Removed: `success-text`, `info-text`, and the 004 values `#2EA043` / `#0969DA`.

Text styles, radii (4 / 8 / 12 / full), the menu shadow and fonts: see research R3–R5.

## 4. View state (web, per visit, never stored)

| State | Shape | Initial | Lives in |
|---|---|---|---|
| List filter | `"all" \| "owned" \| "shared" \| "coached"` | `"all"` | `ProgramList` state |
| List search | `string` | `""` | `ProgramList` state |
| Collapsed sections | `Set<string>` of week/day/block/exercise ids | empty (everything expanded) | `ProgramDetail` via `useCollapsed()` |
| Open menus | status picker, Columns, More, rounding | closed | component state |

None of these is written to the draft, the server, history or local storage (FR-015, FR-019, SC-005). Display units and rounding keep their 004 storage (local storage), unchanged.

## 5. Derived values (web, computed)

| Value | Definition | Shown on |
|---|---|---|
| `progress(scope)` | `{ done: number of sets with status COMPLETED, total: number of sets }` over every training-day set in the scope | week ("13/13 sets"), day ("13/13 sets"), exercise ("3/3 done") |
| Progress style | Completed style when `total > 0 && done === total`; otherwise Pending style; rest days have no pill | same |
| Week summary | `"{training days} training day(s) · {sets} set(s)"` | week header |
| Day summary | `"{blocks} block(s) · {exercises} exercise(s) · {sets} set(s)"` | day header |
| Block summary | `"{exercises} exercise(s) · {sets} set(s)"` | block header |
| Exercise summary | `"{sets} set(s) · {reps} × {weight} {unit} · RPE {rpe}"` from the first set, omitting parts whose column is hidden or empty | exercise header |
| Filter counts | number of list items per relation; All = all items | list filters |
| List summary | `"{all} program(s) · {coached} you coach"`; the second part is omitted when coached = 0 | list header |
| Can duplicate row | `relation === "OWNED" \|\| relation === "COACHED" \|\| (relation === "SHARED" && level !== "TRAINEE")` | list row |
| Header mode | `editing` (draft open) · `viewer-editor` (OWNER/FULL, no draft) · `trainee` (TRAINEE) · `view-copy` (VIEW_COPY) | program header actions |

The scope used is the draft in editing mode and the saved program otherwise. Weight in the exercise summary uses the viewer's unit and rounding (004).
