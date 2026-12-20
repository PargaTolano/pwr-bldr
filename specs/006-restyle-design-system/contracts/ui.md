# UI Contract: Fidelity to the Frames

Extends the accessible names in features 001 to 005, which stay valid unless listed here.

## What must match

For each frame in the spec's Design Reference, at 1440 px (desktop) or 390 px (mobile):

- position and size of every drawn element, within 1 px;
- padding, gap, radius and border, within 1 px;
- colour and type style, exactly;
- order of elements and visible wording;
- which elements are present, apart from the differences below.

## Markers for measurement

Shared components and layout regions carry `data-slot` with the component name from the design
file (for example `week-header`, `set-table-header`, `one-rep-max-pill`). The measurement script
selects by these, never by text or CSS class.

## Accessible names that change

| Element | Name |
|---|---|
| Add block button | "Add block" (was "Add new block") |
| 1RM pill while editing | "Set 1RM for {exercise}" |
| Day type pill on mobile while editing | "Make rest day" / "Make training day" |

## Accepted differences

Only these may remain. Anything new needs your approval.

1. Trainee view omits Share and Edit (permissions).
2. No Tip box in exercise details (no data).
3. The column menu lists the real column types, not Tempo and Rest.
4. "Coached by {name}" follows the eyebrow as "Program · Coached by {name}".
5. The deleted-trainee notice and validation messages appear when they apply.
6. Images, names and numbers come from real data.
7. On touch devices hit areas are larger than the drawing, without changing what is seen.
8. Widths set by text (drawn as "hug") may differ by up to 2 px per text run inside the
   element: the browser measures text, and adds letter-spacing after the last letter,
   differently from the design file. Pills cancel the trailing letter-spacing of their text;
   the rest is measurement. Approved 2026-12-19 (2 px: 2026-12-19, option 3 of `notes.md`).
9. "Exercise — no exercise chosen" is drawn on its own, 8 px wider than an exercise card's place
   in a program; the app's empty card is as wide as the other cards. Approved 2026-12-19.
10. On mobile the set table keeps Notes at least 240 px wide and scrolls sideways, so its rows are
    wider than the 760 px drawn (984 px, 1056 px while editing). Approved 2026-12-19.
11. Where the set table has no drag grip (trainee, view-and-copy and viewing), the "Set" header
    starts at the left with the set numbers, not indented as drawn. Design owner's change,
    2026-12-20.
