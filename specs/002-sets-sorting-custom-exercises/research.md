# Research: Set Tables, Drag Sorting and Custom Exercises

## R1. Drag and drop

- **Decision**: `@dnd-kit/core` + `@dnd-kit/sortable`, with one `DndContext` per sibling list and
  drag started only from the handle.
- **Rationale**: pointer, touch and keyboard sensors, auto-scroll and screen-reader
  announcements are built in (FR-009). A context per list makes cross-parent moves impossible.
- **Alternatives**: native HTML drag and drop (no touch or keyboard support);
  `@hello-pangea/dnd` (heavier, awkward with nested tables); move up/down buttons (spec asks for
  drag handles).

## R2. Shape of sets

- **Decision**: separate `BlockExercise` and `ExerciseSet` tables; set values stay a jsonb map
  from column id to cell. The model is `ExerciseSet` to avoid clashing with JavaScript's `Set`.
- **Rationale**: matches the container/table concept and reuses the cell rules unchanged.
- **Alternatives**: a jsonb array of sets on `Row` (no stable set identity in the database);
  keeping the name `Row` with a set number (repeats the exercise on every set).

## R3. Converting existing programs

- **Decision**: SQL in migration `0002` converts the tables. Then an idempotent script,
  `prisma/convertHistory.ts`, run after `migrate deploy`, appends one history entry (and bumps
  `version`) for each program whose latest snapshot is in the old shape. `updatedAt` is kept.
- **Rationale**: the hash needs the TypeScript canonical JSON code, and R-08 forbids rewriting
  old entries. Verification hashes stored snapshots, so old entries stay valid. The version bump
  makes a draft opened before the upgrade fail with 409.
- **Alternatives**: hashing in SQL (a second implementation that could drift); no new entry (the
  stored program would differ from its latest history entry).

## R4. Catalog primary key

- **Decision**: `Exercise.id` becomes a uuid. The old string moves to `slug`, not unique, with a
  partial unique index for seeded rows (`createdById IS NULL`) so the seed can upsert by slug.
- **Rationale**: FR-014 to FR-016. Same-named exercises can coexist.
- **Alternatives**: suffixing the string id (`Name_2`), which breaks "same format" and leaks how
  many other users used a name.

## R5. Upload transport

- **Decision**: `multipart/form-data` handled by `multer` 2 in memory, on the single create
  route: a `data` field with JSON and up to 5 `images` files.
- **Rationale**: one request creates exercise and images together (FR-023). The body is read only
  after the session is checked.
- **CSRF**: today changing requests must be JSON. This route also accepts multipart, but only with
  the header `X-Requested-With: pwr-bldr`, which a cross-site form cannot send.
- **Alternatives**: base64 inside JSON (a third larger, needs a very large JSON limit); upload
  first and attach later (orphan files).

## R6. Storing and serving images

- **Decision**: type detected from the leading bytes (JPEG, PNG, WebP, GIF), no library. Files go
  to `/uploads/exercises/<exerciseId>/<uuid>.<ext>`: written to a temporary folder, renamed into
  place, and removed if the database insert fails. Served by an authenticated route that checks
  the creator, with `X-Content-Type-Options: nosniff`.
- **Rationale**: FR-020 to FR-023. Client file names are never used.
- **Alternatives**: `express.static` on `/uploads` (no ownership check); re-encoding with `sharp`
  (not required by the spec).

## R7. Name-derived slug

- **Decision**: strip diacritics, replace spaces and `/` with `_`, remove anything outside
  `[A-Za-z0-9_-]`. Reject a name that leaves no letter or digit.
- **Rationale**: matches ids such as `3_4_Sit-Up` in free-exercise-db.

## R8. Catalog vocabularies

- **Decision**: category, level, force, mechanic, equipment and muscles are constants in
  `packages/shared`, taken from the pinned dataset's schema. The seed fails on an unknown value.
- **Rationale**: the dataset is pinned to one commit, so the values are fixed and one Zod schema
  serves form and API.
- **Alternatives**: an endpoint returning distinct values (more moving parts, weaker validation).

## R9. Weekdays when reordering days

- **Decision**: the move action reorders day contents and leaves the list of weekdays in place
  (FR-010).

## R10. Request size

- **Decision**: raise the JSON body limit from 2 MB to 5 MB and the calculation preview limit
  from 2000 rows to 10000 sets.
- **Rationale**: a program now carries one entry per set.

## R11. Linking weight and %1RM

- **Decision**: in a block with both columns, the set's typed value is the **anchor**:
  `percentage → weight = round1(1RM × % ÷ 100)` (existing `workingWeight`), and
  `weight → percentage = round1(weight ÷ 1RM × 100)`. RPE is computed afterwards from the
  resolved weight and reps (`computeRpe`, `@finegym/fitness-calc`).
- **Rationale**: FR-024. Weight and 1RM are in the program's unit, so the ratio needs no
  conversion (R-11). The library has no weight-to-percentage function, so it is a plain ratio.
- **Edge**: a weight of 0 gives no percentage (shown "—"), because a percentage must be above 0.
- **Alternatives**: keep a binding flag on the column (the spec removes the option).

## R12. Which value is the anchor

- **Decision**: reuse the cell's `source`. The typed value is `manual`, the other `computed`.
  When both are `manual` or carry no source (data saved before this change), the percentage is
  the anchor and the weight becomes `computed` (FR-027). Server and browser use the same rule.
- **Rationale**: FR-025 needs one bit per set, and `source` already exists on cells, so the
  stored shape grows by nothing.
- **Clearing**: clearing the anchor also clears the calculated partner, which has nothing to come
  from. Removing one of the two columns, or changing its type, turns the partner's calculated
  values into typed ones and keeps them.
- **Missing 1RM**: the partner is `computed` with `value: null, missingOneRepMax: true`
  ("1RM missing"). Legacy sets with both typed values are left alone until a 1RM exists, then
  follow FR-027.
- **Alternatives**: a `lastTyped` field on the set (new shape, same information).

## R13. RPE calculated by default

- **Decision**: the browser gives an RPE cell `source: "computed"` when a set is added in a block
  with an RPE column, when an RPE column is added (for every set without a typed value), and when
  a typed RPE is cleared. Typing makes it `manual`; the Auto button switches back.
- **Rationale**: FR-026, while sets saved before this change keep their empty RPE cells, so their
  values do not change (SC-002).
- **Alternatives**: treating a missing RPE cell as computed (would add values to existing
  programs).

## R14. Removing the binding and recording the change

- **Decision**: migration `0003` drops `Column.boundPercentageColumnId`; the shared schema drops
  `boundPercentageColumnClientId`. The conversion step (`appendConversionEntries`) is generalized:
  for each program it loads the content, applies the calculations, and, when the snapshot differs
  from the latest history entry, writes the tree, bumps `version` and appends one entry.
  `updatedAt` is kept. A second run finds nothing to change.
- **Rationale**: R-08 and research R3: the stored program must match its latest entry, old
  entries are never rewritten, and the version bump rejects drafts opened before the upgrade.
- **Alternatives**: recalculating on load only (stored data and history would disagree with the
  screen); editing migration `0002` in place (it has already run on development data).
