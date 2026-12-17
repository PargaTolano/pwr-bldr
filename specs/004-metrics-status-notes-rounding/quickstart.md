# Quickstart: validate metrics, units, status colors, set notes and rounding

## Prerequisites

- Docker with Compose. Everything runs from `docker/docker-compose.yml` (R-01).
- Back up the `db-data` volume first if your development data matters. Migration `0005`
  converts imperial weights to kg and renames set notes to failure reasons. The conversion step
  then appends one history entry per program ([research R4](./research.md#r4-moving-existing-imperial-data-to-kg)).
- Before upgrading, note one imperial program's weights, one computed weight and one Attempted
  set's notes, to compare afterwards.

## Start and test

```bash
docker compose -f docker/docker-compose.yml up --build    # migrate deploy, then convertHistory
pnpm --filter @pwr-bldr/shared test     # units round-trip, time parsing, cell rules
pnpm --filter @pwr-bldr/api test        # migration, feedback, save, calc
pnpm --filter @pwr-bldr/web test        # set table, preferences, rounding, highlighting
```

Expected: all suites pass. The API log shows the conversion count once, and `0` on a restart.

## Accounts

Use **coach@example.com** and **ana@example.com**, as in 003. The coach has a coached copy
shared with Ana at trainee level, holding a block with Weight, %1RM, Reps, RPE (computed), Time,
Distance and Power columns, and a Back Squat 1RM of 142 kg.

## Scenarios

| # | Steps | Expected | Spec |
|---|---|---|---|
| 1 | Open the pre-upgrade imperial program. | Weights, the computed weight and 1RMs show the same lbs values as before; the old Attempted notes appear under Failure reason; Notes column empty. | FR-011, FR-024, SC-004 |
| 2 | Coach, editing mode: add Time, Distance, Power columns; try adding a second Time. | Three new types offered; duplicate refused. | US1-1, FR-001 |
| 3 | Enter 7:30, then 0:10.5, then 90, then 7:75 and 0:10.555 in Time. | 7:30, 0:10.50, 1:30; the last two refused with a message naming set and field. | US1-2/3/4, FR-002 |
| 4 | Enter 250 in Power, -5 in Distance, 2.5 in Power. | 250 W; the other two refused. | US1-5, FR-003/004 |
| 5 | Distance unit yd, enter 400; switch to m, ft, in, back to yd. | 365.76 m, 1200 ft, 14400 in, 400 yd exactly. No history entry. | US1-6, US4-2/5, FR-012 |
| 6 | Weight unit lbs on a metric program with 100 kg; reload; open another program. | 220.46 lbs; still lbs after reload and in the other program. | US4-1/6, FR-009 |
| 7 | Ana (trainee) changes units. | Display changes; coach's view unaffected; history unchanged. | US4-3, FR-008 |
| 8 | Ana marks set 1 Completed, set 2 Attempted, leaves set 3 Pending, in light and dark themes. | Green/blue text (#1A7F37 / #4493F8 in their themes) and 8% row tints; set 3 unchanged; updates instantly. | US2, FR-013–017 |
| 9 | Ana writes a note on the Completed set and leaves the Attempted set's failure reason empty. | Both saved at once; Attempted allowed with no reason. | US3-3/5, FR-022/023 |
| 10 | Coach opens the copy. | Block section reads "Coach Notes"; sees Ana's note and can edit it. | US3-1/4, FR-019/021 |
| 11 | Coach and Ana edit the same set's notes at the same time. | Two history entries, coach first, Ana's value final. | FR-022, R-18 |
| 12 | Ana sets rounding 2.5 on the block; 75% of 142 kg in a set. | Weight 107.5 kg with ≈ marker whose tooltip shows 106.5 kg; label "Rounded to 2.5 kg"; computed RPE from 107.5; coach still sees 106.5. | US5-2/4/7, FR-028/030a/032 |
| 13 | Ana switches to lbs with rounding 5. | shown 235 lbs; tooltip shows 234.8 lbs; label "Rounded to 5 lbs". | FR-030 |
| 14 | Coach, block without %1RM, rounding 5, types 101 kg and saves. | 100 kg saved; history entry for the edit; no entry for choosing rounding. | US5-3, FR-029/031 |
| 15 | Set rounding back to None; reload. | Stored values shown again; weight typeable; choice remembered per block after reload. | US5-5/6 |
| 16 | In DevTools local storage, set the key to `{"weightUnit":"stone"}`; reload. | Defaults used, no error. | Edge cases |
