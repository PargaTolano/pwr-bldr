# API Contract Changes: Programs UX Redesign

Only one endpoint changes behavior; no endpoint, request or response shape is added or removed.

## POST /programs/:id/copy — changed naming

Used by "Copy to my programs" on the program page and by the new list-row Duplicate (FR-015a, FR-015b).

**Request**: no body (unchanged).

**Response 201** (unchanged shape):

```json
{ "id": "<uuid of the new program>" }
```

**Changed behavior**: the new program's `name` is `copyName(source.name)`:

| Source name | Copy name |
|---|---|
| `UL UFB` | `UL UFB (copy)` |
| `UL UFB (copy)` | `UL UFB (copy) (copy)` |
| 100-character name `AAAA…A` | first 93 characters, trailing spaces removed, + ` (copy)` (≤ 100 characters) |

**Unchanged**:
- Permission: caller's role must be `OWNER`, `FULL` or `VIEW_COPY`; `TRAINEE` → 403 with the existing message, unknown or inaccessible program → 404.
- The copy is owned by the caller with full permissions, includes weeks, days, blocks, columns (with feedbackable flags), exercises, sets and 1RMs, resets set status and feedback as before, and starts its own history (R-07, R-08).

**Not affected**: the coached copy created by `POST /programs/:id/shares` with level `TRAINEE` keeps the source name.

## GET /programs — unchanged

Filter counts, search and the "N programs · M you coach" summary are computed by the web client from the existing `ProgramListItem[]` (research R10). Duplicate visibility uses the existing `relation` and `level` fields.

## GET /programs/:id — unchanged

The trainee header note uses the existing `access.coach` (research R13).
