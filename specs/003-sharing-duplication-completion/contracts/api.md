# API Contract: changes to 002

Base contracts: [001](../../001-program-builder-core/contracts/api.md) and
[002](../../002-sets-sorting-custom-exercises/contracts/api.md). Only changes are listed. Every
route needs a session. JSON writes need `X-Requested-With: pwr-bldr` as before.

Roles come from [research R2](../research.md#r2-one-access-check-for-every-program-route). A
caller with no role on a program gets **404**; a role that may see the program but not do the
action gets **403**.

## `GET /api/programs`

Every program the caller can open, most recently updated first.

```text
200: [{ id, name, unitSystem, updatedAt,
        relation: "OWNED" | "COACHED" | "SHARED",
        level: "FULL" | "VIEW_COPY" | "TRAINEE" | null,   // null unless SHARED
        trainee: string | null, coach: string | null }]    // emails, from the active TRAINEE share
```

## `GET /api/programs/:id`

Any role. The content shape gains:

```text
editVersion: int,
access: { role: "OWNER" | "FULL" | "VIEW_COPY" | "TRAINEE",
          coach: string | null, trainee: string | null },
columns[]: { …, feedbackable: boolean },
sets[]:    { …, status: "PENDING" | "COMPLETED" | "ATTEMPTED", notes: string,
             performed: { [columnClientId]: number } }
```

## `PUT /api/programs/:id/content`

OWNER or FULL. `baseVersion` is now compared with `editVersion`. The request also sends
`version` (the full version the draft was loaded at) and `feedbackChanges`: the feedback fields
the draft changed on already-saved sets, as `"<setId>:status"`, `"<setId>:notes"` or
`"<setId>:performed.<columnId>"`.

- Feedback fields not listed keep their stored value, so feedback recorded while the draft was
  open is never overwritten by the draft's stale copy.
- A listed field that a trainee changed after `version` is saved twice: the draft's value as one
  history entry, then the trainee's value as a second (R-18).

- Sets and columns accept the new fields above. Feedback fields of sets that exist in storage
  are merged per [research R5](../research.md#r5-coach-first-trainee-second-r-18-fr-029-fr-029a).
- **200**: the merged content.
- **409**: `editVersion` moved on (a non-feedback change since the draft started).
- **403**: VIEW_COPY or TRAINEE. **404**: no role (for example, access revoked meanwhile).
- **400**: as before, plus `…sets.N.notes` (over 500), `…sets.N.performed.<columnId>`
  (unknown column, or value fails the column's rule).

## `PATCH /api/programs/:id/sets/:setId/feedback` (new)

OWNER, FULL or TRAINEE, in viewing mode.

```text
request: { version: int,
           status?: "PENDING" | "COMPLETED" | "ATTEMPTED",
           notes?: string,                                   // ≤ 500
           performed?: { [columnClientId]: number | null } } // null clears
200:     the full program content (same shape as GET)
```

- At least one of `status`, `notes`, `performed`.
- `notes` is accepted only when the resulting status is `ATTEMPTED`.
- TRAINEE: `performed` keys must be feedbackable columns, else **403**.
- **400**: field errors on `status`, `notes`, `performed.<columnId>`; empty request.
- **404**: unknown set in this program, or no role.
- `version` decides "same moment" for R-18; it never causes a 409.

## `POST /api/programs/:id/copy` (new)

OWNER, FULL or VIEW_COPY. Creates the caller's own independent copy.

- **201**: `{ id }` of the new program, owned by the caller, with every set `PENDING`.
- **403**: TRAINEE.

## `GET /api/programs/:id/shares` (new)

OWNER only.

```text
200: [{ id, recipientEmail, level, createdAt }]   // active shares only
```

## `POST /api/programs/:id/shares` (new)

OWNER only.

```text
request: { email: string, level: "FULL" | "VIEW_COPY" | "TRAINEE" }
201:     { share: { id, recipientEmail, level, createdAt, programId },
           coachedCopyId: string | null }   // set when level is TRAINEE
```

- `FULL` / `VIEW_COPY`: creates the share of this program, or replaces the caller's active
  share with this recipient (R-16).
- `TRAINEE`: revokes any active share of this program with this recipient, creates a coached
  copy, and creates its `TRAINEE` share. `share.programId` is the copy.
- **400** on `email`: empty or invalid, no active account, or the caller's own.

## `DELETE /api/programs/:id/shares/:shareId` (new)

OWNER only. Revokes an active share of this program.

- `FULL` / `VIEW_COPY`: **204**. The recipient's next request on the program gets 404.
- `TRAINEE`: ends coaching (R-09). **200** `{ newOwnerEmail }`. The former coach's next request
  gets 404.
- **404**: no such active share on this program.

## `DELETE /api/programs/:id`

OWNER only, as before. FULL gets **403**.

## `GET /api/exercises/:id` and `GET /api/uploads/exercises/:exerciseId/:file`

Also allowed when the exercise is used in a program the caller can open (FR-011). Search
(`GET /api/exercises`) is unchanged: seeded plus own.

## `GET /api/programs/:id/history[/verify]`

OWNER only, as before.
