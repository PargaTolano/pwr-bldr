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
