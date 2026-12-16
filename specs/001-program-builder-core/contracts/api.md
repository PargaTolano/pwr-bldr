# API Contract: Program Builder Core

Base path is `/api`. Bodies are JSON, and requests that change data must send `Content-Type: application/json`. Authentication uses the session cookie (`sid`, HttpOnly). Request and response schemas are Zod schemas exported from `packages/shared/src/schemas`; this file names them.

**Error responses** (constitution › Error Handling): `{ "message": string, "fieldErrors"?: Record<string, string[]> }`

| Status | Meaning |
|---|---|
| 400 | Invalid input. `fieldErrors` gives the path of each invalid field. |
| 401 | No session, or bad credentials. |
| 404 | Not found **or not owned** (FR-007). The response never says which. |
| 409 | Conflict: the email is already registered, or the save is stale. |
| 500 | Generic message only, with no stack trace and no database text. |

Every route except the `/auth/*` routes for register and login returns **401** without a session.

---

## Auth (`users` module)

### `POST /api/auth/register`
- **Body** `RegisterInput`: `{ email: string(email), password: string(8..128) }`
- **201**: `{ user: { id, email } }`, and a session starts (spec US1 scenario 1).
- **400**: invalid email or password too short.
- **409**: `{ message: "This email is already in use." }` (R-14, FR-002, including deleted accounts).

### `POST /api/auth/login`
- **Body** `LoginInput`: `{ email, password }`
- **200**: `{ user: { id, email } }`, and a session starts.
- **401**: `{ message: "Email or password is incorrect." }`. The message is the same whatever the cause (FR-006), including for deleted accounts.

### `POST /api/auth/logout`
- **204**: the session is destroyed (FR-004).

### `GET /api/auth/me`
- **200**: `{ user: { id, email } }`
- **401**: no session. The web uses this for its route guard (FR-005).

---

## Programs (`programs` module)

### `GET /api/programs`
- **200** `ProgramListItem[]`, sorted by `updatedAt` descending (FR-009):
  `{ id, name, unitSystem, trainee: null, coach: null, updatedAt: ISO-8601 }`
- Only programs the caller owns that are not deleted.

### `POST /api/programs`
- **Body** `CreateProgramInput`: `{ name: string(1..100), unitSystem: "IMPERIAL" | "METRIC", dayLabeling?: "NUMBERED" | "WEEKDAYS" }`
- **201** `ProgramContent`: version 1, with no weeks. It writes history entry #1 (R-08).

### `GET /api/programs/:id`
- **200** `ProgramContent`: the full tree, with computed cells already filled in by the server.
- **404**: not found, not owned, or deleted.

### `PUT /api/programs/:id/content`: Save (FR-017a)
- **Body** `SaveProgramInput`: `{ baseVersion: int, program: ProgramContentInput }`
- In **one transaction**, the server:
  1. Checks ownership (404 if not owned).
  2. Checks `baseVersion === version` (409 `{ message: "This program changed since you started editing. Reload to continue." }` if not).
  3. Validates the whole tree (400 with `fieldErrors` paths such as `weeks.0.days.1.blocks.0.rows.2.exerciseId`).
  4. Recomputes the bound weights and computed RPEs.
  5. Replaces the tree.
  6. Appends exactly one history entry (FR-035).
  7. Raises `version` by 1 and sets `updatedAt`.
- **200** `ProgramContent`: the saved state.

### `DELETE /api/programs/:id`
- **204**: sets `deletedAt` (R-10, FR-036). Never removes rows.

### `ProgramContentInput` shape (for Save)
```text
{
  name, unitSystem, dayLabeling,
  oneRepMaxes: [{ exerciseId, value, sourceWeight?, sourceReps? }],
  weeks: [{ id?, days: [{ id?, type, weekday?, blocks: [{
      id?, title, description?, notes,
      columns: [{ clientId, name, type, boundPercentageColumnClientId? }],
      rows: [{ exerciseId, values: { [columnClientId]: Cell } }]
  }]}]}]
}
```
- `position` comes from the order in each array.
- `clientId`s are uuids made in the browser, so new columns can refer to each other before they exist on the server. The server keeps them as the column ids.
- Server-side validation includes everything listed in [data-model.md](../data-model.md): unique column names (ignoring case), one EXERCISE column per block, at most one column per other type, unique `exerciseId` per block, the weekday ordering, no blocks on a REST day, the cell ranges, and FR-026.

### `ProgramContent` (response)
The same as `ProgramContentInput`, plus `id`, `version`, `createdAt` and `updatedAt`. Columns carry their id (as both `id` and `clientId`), rows carry an `id`, and rows and 1RMs carry `exerciseName` for display (ignored on save). Weight and RPE cells include `source` and, where it applies, `missingOneRepMax`.

---

## Calculation (`programs` module, uses `lib/calc`)

### `POST /api/calc/one-rep-max`
- **Body**: `{ weight: number > 0, reps: int 1..20 }`
- **200**: `{ oneRepMax: number, formulas: Record<FormulaName, number> }`. The value is the mean of the seven formulas (research R1).

### `POST /api/calc/preview`
- **Body**: `{ unitSystem, oneRepMaxes: [{ exerciseId, value }], rows: [{ key: string, exerciseId, percentage?, weight?, reps?, rpeMode: "computed" | "manual" | "none" }] }`
- **200**: `{ results: [{ key, weight?: number | null, missingOneRepMax?: boolean, rpe?: number }] }`
- This is a draft-only helper for live display (research R8). It is stateless and stores nothing.

---

## Exercise catalog (`programs` module)

### `GET /api/exercises?query=<text>&limit=<1..50, default 20>`
- **200**: `[{ id, name, equipment }]`, matched by name ignoring case. Returns `[]` when nothing matches (spec edge case "No exercises found").

### `GET /api/exercises/:id`
- **200**: `{ id, name, instructions: string[], images: string[] (absolute /api/exercise-images/... URLs), equipment: string | null, primaryMuscles, secondaryMuscles }`
- **404**: unknown id.

### `GET /api/exercise-images/:exerciseId/:file`
- Static, read-only JPEGs bundled in the image (research R5). Needs a session, like every other non-auth route.

---

## History (`history` module)

### `GET /api/programs/:id/history`
- **200**: `[{ sequence, hash, prevHash, createdAt }]`, newest first. Owner only.

### `GET /api/programs/:id/history/verify`
- **200**: `{ valid: boolean, entries: int, firstInvalidSequence?: int }`. It recomputes every hash in order (SC-009).

---

## Web routes (UI contract)

| Path | Access | Screen |
|---|---|---|
| `/login` | public (redirects to `/programs` if logged in) | Login form |
| `/signup` | public (redirects to `/programs` if logged in) | Sign-up form |
| `/programs` | session | Program list with columns Name, Trainee (—), Coach (—), Last update, and "New program" |
| `/programs/:id` | session and owner | Program detail with weeks, days, blocks, tables and notes. A view/edit toggle; Save and Discard while editing. A 1RM panel. |
| `*` (any other path) | session | Redirects to `/login` without a session, otherwise to `/programs` |
