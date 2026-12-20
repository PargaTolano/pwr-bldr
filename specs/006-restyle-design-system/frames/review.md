# Design review (SC-006)

Each frame beside the running app. The app pictures (`*.app.png`) are not committed: run `pnpm visual` to make them.
Measured differences are in [report.md](report.md): none outside the accepted ones.

Mark each screen **Accept** or write what is wrong.

## Program list

| Design | App |
|---|---|
| ![design](program-list.png) | ![app](program-list.app.png) |

- [X] Accept

## Program list · Mobile

| Design | App |
|---|---|
| ![design](program-list-mobile.png) | ![app](program-list-mobile.app.png) |

- [X] Accept

## Program editor

| Design | App |
|---|---|
| ![design](program-editor.png) | ![app](program-editor.app.png) |

- [X] Accept

## Program editor · Mobile

| Design | App |
|---|---|
| ![design](program-editor-mobile.png) | ![app](program-editor-mobile.app.png) |

- [X] Accept

## Exercise — no exercise chosen

| Design | App |
|---|---|
| ![design](exercise-empty.png) | ![app](exercise-empty.app.png) |

- [X] Accept

## Program Trainee View Mode

| Design | App |
|---|---|
| ![design](program-trainee.png) | ![app](program-trainee.app.png) |

- [X] Accept — first not accepted 2026-12-20: "Align set column header text to left". Fixed (exception 11); T069 closed by the design owner 2026-12-20.

## Program Trainee View Mode · Mobile

| Design | App |
|---|---|
| ![design](program-trainee-mobile.png) | ![app](program-trainee-mobile.app.png) |

- [X] Accept — first not accepted 2026-12-20: "Align set column header text to left". Fixed (exception 11); T069 closed by the design owner 2026-12-20.

## Program View and Copy Mode

| Design | App |
|---|---|
| ![design](program-view-copy.png) | ![app](program-view-copy.app.png) |

- [X] Accept — first not accepted 2026-12-20: "Align set column header text to left". Fixed (exception 11); T069 closed by the design owner 2026-12-20.

## Program View and Copy Mode · Mobile

| Design | App |
|---|---|
| ![design](program-view-copy-mobile.png) | ![app](program-view-copy-mobile.app.png) |

- [X] Accept — first not accepted 2026-12-20: "Align set column header text to left". Fixed (exception 11); T069 closed by the design owner 2026-12-20.

## Dialog · Choose exercise

| Design | App |
|---|---|
| ![design](dialog-choose-exercise.png) | ![app](dialog-choose-exercise.app.png) |

- [X] Accept

## Dialog · Exercise details

| Design | App |
|---|---|
| ![design](dialog-exercise-details.png) | ![app](dialog-exercise-details.app.png) |

- [X] Accept

## Dialog · Create exercise

| Design | App |
|---|---|
| ![design](dialog-create-exercise.png) | ![app](dialog-create-exercise.app.png) |

- [X] Accept

## Dialog · New program

| Design | App |
|---|---|
| ![design](dialog-new-program.png) | ![app](dialog-new-program.app.png) |

- [X] Accept

## Dialog · New program — Units open

| Design | App |
|---|---|
| ![design](dialog-new-program-units-open.png) | ![app](dialog-new-program-units-open.app.png) |

- [X] Accept

## Dialog · New program — Day labels open

| Design | App |
|---|---|
| ![design](dialog-new-program-day-labels-open.png) | ![app](dialog-new-program-day-labels-open.app.png) |

- [X] Accept

## Status picker — states and shared components

| Design | App |
|---|---|
| ![design](status-picker-states.png) | ![app](components.app.png) |

- [X] Accept

## Accepted exceptions

From [contracts/ui.md](../contracts/ui.md#accepted-differences):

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
11. Where there is no drag grip, the "Set" header starts at the left with the set numbers.
    Asked for 2026-12-20.

Also standing, outside the frames:

- Keyboard focus on a select field is the drawn 1 px primary border, not 2 px.
- Contrast below 4.5:1: danger text on danger-subtle (about 3.7:1) and borders on surfaces (about 1.5:1), both in the constitution; also danger error text on `surface`, in dialogs and the sign-in card (about 4.25:1), **not yet listed there**.

## Screens with no frame

Screenshots at 1440 and 390 px are in [undrawn/](undrawn/).

- [X] Accept
