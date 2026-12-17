# Quickstart & Validation: Sets, Sorting and Custom Exercises

See [contracts/api.md](./contracts/api.md) and [data-model.md](./data-model.md) for details.

## Run

```bash
docker compose -f docker/docker-compose.yml up --build
```

Open <http://localhost:5173>.

## Automated checks

```bash
docker compose -f docker/docker-compose.yml run --rm api pnpm -r typecheck
docker compose -f docker/docker-compose.yml run --rm api pnpm -r test
```

| Area | Proves |
|---|---|
| shared | Set and column rules, weight rule per set, slug format, vocabularies, computed percentage may be empty |
| API | Save and reload keeps set and item order; per-set calculations; history verifies; another user's exercise is hidden in search, detail, image and save; bad type, oversize or failed create leaves no row and no file; multipart without the header is refused; weight ⇄ percentage both ways then RPE, missing 1RM, weight 0, both-typed keeps the percentage; recalculation step appends one entry per changed program and is idempotent |
| web | Add, duplicate, delete set; move actions including weekdays; no handles in view mode; create dialog selects the new exercise; typing weight or percentage flips which is calculated; new sets get a calculated RPE; removing a linked column keeps the partner's values |

## Upgrade check (FR-007, SC-002)

1. On the previous commit, start the app and save a program with a Sets value of 4, one row
   without a Sets value, and a 1RM. Stop it without `-v`.
2. Start this version. The program shows 4 identical sets and 1 set, with the same values and 1RM.
3. `GET /api/programs/:id/history/verify` returns `valid: true`, with one more entry.
4. Restart: no further entry is added.

## Linking check (FR-024 to FR-027)

1. Block with Reps, Weight, %1RM, RPE; 1RM of 100 kg for the exercise. Add a set: RPE shows "auto".
2. Type 80 in %1RM: weight shows 80 "auto". Type 85 in weight: %1RM shows 85 "auto", RPE updates.
3. Change the 1RM to 110: weight 85 stays, %1RM becomes 77.3.
4. Type @8 in RPE: it is kept on the next 1RM change; "Auto" returns it to calculated.
5. Remove the 1RM: the calculated cell shows "1RM missing" and the typed one stays.
6. Upgrade: a set saved earlier with 80% and 90 kg typed (unbound) shows 80% and 80 kg after
   start-up; history verifies with one more entry; a restart adds none.

## Manual walkthrough

1. **Sets**: add an exercise, give it 3 sets with different values, duplicate one, delete one,
   Save, reload.
2. **Sorting**: drag one set, exercise, block, day and week with the mouse; repeat one with touch
   emulation and one with the keyboard (focus handle, Space, arrows, Space). Save and reload.
3. **Weekdays**: with Mon/Wed/Fri, drag Friday's day to the top. It becomes Monday.
4. **Custom exercise**: from the picker, create one with two images. It is selected. Its details
   show both images. Create another with the same name; both appear in search.
5. **Uploads**: try a text file renamed to `.jpg` and a file over 5 MB. Both are refused.
6. **Persistence**: `up --build` again. The images still show.
7. **Privacy**: a second user finds neither the exercise nor its image URL.

## Validation record (2026-12-16)

Recorded before FR-024 to FR-027 were added; see the second record below for the linking check.

Run under separate Compose projects with their own volumes and ports.

- `pnpm -r typecheck` clean; `pnpm -r test` passed 113 tests (shared 25, API 50, web 38).
- Upgrade check: data saved by the previous commit, then started with this version on the same
  volumes. A Sets value of 4 became 4 identical sets, a row without one became 1 set, the 1RM and
  `updatedAt` were kept, history verified with 3 entries, and a restart added none.
- Walkthrough in headless Chrome: 16 of 16 checks passed, including mouse, keyboard and emulated
  touch dragging of sets; mouse dragging of exercises, blocks, days and weeks; both refused
  uploads; and a second user finding neither the exercise nor its image.
- Images were still served after the containers were rebuilt and recreated.
- Not checked: a physical touch device.

Observed, outside this feature's scope:

- The weekday selector in edit mode clips its text.
- Two exercises with the same name can be told apart in the picker, but not in the 1RM panel or
  the block.

## Validation record: linked weight and %1RM (2026-12-16)

Run in throwaway containers and a separate Compose project with its own volumes and ports.

- `pnpm -r typecheck` clean; `pnpm -r test` passed 141 tests (shared 34, API 61, web 46).
- Upgrade (linking check step 6): data saved by the code from before this change, then started
  with the new code on the same volumes. A set with 80% and 90 kg typed (unbound) became 80% and
  80 kg, the bound set kept its values, `updatedAt` was kept, history verified with one more entry,
  and a restart changed none.
- Linking check steps 1 to 5 in headless Chrome: all passed, including a cleared calculated RPE
  being refilled.
- Drag, in headless Chrome: a drop away from the list kept the order; a drop on a sibling and a
  keyboard move still sorted. Touch was not rechecked.
