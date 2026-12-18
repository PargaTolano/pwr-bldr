# Quickstart: validate the programs UX redesign

Design reference: [programs-ux-list-detail.md](../../programs-ux-list-detail.md) and the frames in `pwr-bldr-ux.figcraft` (page `Programs`). Contracts: [api.md](./contracts/api.md), [ui.md](./contracts/ui.md).

## Prerequisites

- Docker with Compose. Everything runs from `docker/docker-compose.yml` (R-01). No migration in this feature.
- Fonts are bundled with the web app; the browser must load no file from outside the app (check the Network tab: no request leaves the app's own origin and the API).

## Start and test

```bash
docker compose -f docker/docker-compose.yml up --build
pnpm --filter @pwr-bldr/shared test     # copyName
pnpm --filter @pwr-bldr/api test        # copy naming, truncation, coached copies keep the name
pnpm --filter @pwr-bldr/web test        # list, header modes, set table, pills, collapse, contrast
pnpm typecheck
```

Expected: all suites pass.

## Accounts

Use **coach@example.com** and **ana@example.com**, as in 003 and 004. The coach owns a program `UL UFB` and a coached copy shared with Ana at trainee level; a third program is shared with Ana at View and copy and a fourth at Full. One block has Reps, Weight, %1RM and RPE with Log actual on Reps, Weight and RPE, plus a Time column.

## Scenarios

| # | Steps | Expected | Spec |
|---|---|---|---|
| 1 | Open `/programs` at 1440 px wide and compare with frame `Program list`. | Dark palette, Inter text, top bar with "pwr-bldr", "Programs", email and Log out; header "Programs" with "N programs · M you coach" and "New program". | US1, US4-1, FR-001–011 |
| 2 | As coach, read the filters; type "ufb" in Search programs; switch to Owned; type "zzz". | Each filter shows its count; search narrows by name ignoring case and counts stay; Owned keeps the search; "No programs match ‘zzz’." | US4-2/7, FR-012, FR-015 |
| 3 | As coach, choose Duplicate on `UL UFB`. | `UL UFB (copy)` appears at the top, owned by the coach; no history added to the original. | US4-8, FR-015a |
| 4 | As Ana, look at the rows. | Duplicate is present on the Full and View-and-copy rows, absent on the coached row; Delete only where allowed (003). | US4-9, FR-015a |
| 5 | As Ana, open the View-and-copy program and choose Copy to my programs. | The new program is named "<name> (copy)". | FR-015b |
| 6 | Create a program with a 100-character name and duplicate it. | Copy name ends with " (copy)" and is at most 100 characters. | Edge cases |
| 7 | Open `UL UFB` as coach (viewing), then Edit; open the coached copy as Ana; open the View-and-copy program as Ana. | Header actions match [ui.md](./contracts/ui.md#header-actions-by-mode); Ana's coached copy shows no actions and "Coached by coach@example.com"; unit selects in every mode. | US3-1/2/3/3a/4, FR-016 |
| 8 | As Ana on the coached copy: set set 1 Completed, set 2 Attempted, leave set 3 Pending. | Mint Check pill, Amber Minus pill with a Failure reason box (0/500), neutral dot pill; rows not tinted; exercise pill "1/3 done", day and week pills update at once. | US2-5/6/7, US3-13, FR-019a, FR-027–029 |
| 9 | As the View-and-copy user, look at a status pill. | No chevron; activating it opens nothing. | US2-8 |
| 10 | Collapse a week, a day, a block and an exercise; in editing mode, edit a value inside a collapsed block's neighbour, collapse and expand. | Chevron right when collapsed; nothing saved, no unsaved-changes prompt from collapsing; edits kept; reload expands everything. | US3-12, FR-019, SC-005 |
| 11 | Editing mode: "Make rest day" on a day with blocks; cancel; confirm; Discard; repeat and Save. | Confirmation first; Discard restores the blocks; Save records one history entry; weekday kept. | US3-14, FR-019b |
| 12 | Editing mode: open an exercise's More menu; choose Exercise details, close; choose Remove exercise. | Menu holds exactly those two items; details dialog opens; exercise removed from the draft. Viewing mode: no More button. | US3-9, FR-018a |
| 13 | Editing mode: open Columns. | "Table columns" lists only existing column types (no Tempo, Rest) with Show checkbox, drag handle and Log actual switch; turning Log actual on adds a "Done" column right after it. | FR-022 |
| 14 | Open the rounding pill on a block with Weight; choose 2.5. | Pill reads "Rounding: 2.5 kg"; rounded weights keep their marker; blocks without Weight have no pill. | US3-8, FR-020 |
| 15 | Check the set table columns and widths against frame `Set row`. | Order Set, Status, columns with Done, Notes, Actions (editing only); numbers mono and right-aligned; input-cell states match. | US2-1–4, FR-024–026 |
| 16 | Resize to 390 px and compare with the `· Mobile` frames. | 16 px margins; icon-only header buttons with accessible names; summaries, block rounding pill and day progress pill hidden; set table scrolls sideways with every column. | US5, FR-030–031 |
| 17 | With a touch-screen emulator, measure the hit area of an icon button. | At least 44 × 44 px. | FR-007, SC-002 |
| 18 | Run an accessibility checker (e.g. the browser's contrast audit) on each screen. | No contrast failures. | FR-007, SC-002 |
| 19 | Re-run the 001–004 quickstarts' scenarios on the new screens (skipping 004 scenario 8, replaced by #8 here). | All still pass. | SC-006 |
