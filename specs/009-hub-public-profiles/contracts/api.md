# API Contract: Hub, Visibility and Profiles

All routes sit under `/api` and need a session (401). Input is validated with schemas in
`packages/shared/src/schemas`. Errors: `{ message, fieldErrors?, code? }`; codes are in research R6.
A program the caller may not open is always 404 "Program not found.".

## Programs (`programs` module)

### `GET /programs/:id` (changed)

Adds to the response:

```json
{
  "visibility": "PUBLIC",
  "description": "Upper/lower plus full-body split.",
  "tags": ["Hypertrophy", "Upper/lower"],
  "stats": { "average": 4.6, "ratings": 38, "copies": 1284, "myRating": null },
  "access": { "role": "VISITOR", "coach": null, "trainee": null, "canCopy": true,
              "coachingEnded": null }
}
```

- `role` may also be `VISITOR` or `FORMER_COACH`.
- `stats` is `null` for anyone but the owner while the program is private.
- `access.coach` and `coachingEnded.coach`: the coach's display name, or `@handle` without one
  (FR-035a). In the program list, `coach` is still an email.
- `coachingEnded`: `{ "coach": "Coach Rivera" }` for the new owner until dismissed.
- `oneRepMaxes[].value` may be `null`.
- For `VISITOR` the content is the plan only (research R2).

### `PUT /programs/:id/content` (changed)

Body gains `visibility?`, `program.description?` and `program.tags?` (names in order). Missing means
unchanged.

| Status | When |
|---|---|
| 403 | `visibility` sent by someone who is not the owner |
| 409 `PROGRAM_CHANGED` | the existing version conflict |
| 409 `ALREADY_PUBLISHED` | "You already published this exact program." |
| 409 `COACHING_ACTIVE` | "End coaching before making this program public." |

### `POST /programs/:id/copy` (changed)

201 `{ id }` for the owner, or for anyone while public. Otherwise 403 "Copying is off for this
program." when the caller can open it, else 404.

### `GET /programs` (changed)

Items gain `visibility`. Copies kept by a former coach appear with `relation: "COACHED"` and
`readOnly: true`.

### `GET /exercises/:id` and exercise images (changed)

Also available for custom exercises used in a public program. Search is unchanged.

## Hub (`hub` module)

### `GET /hub/programs`

| Query | Notes |
|---|---|
| `q` | text in the name, at most 100 characters |
| `tag` | repeatable, at most 5; compared by key |
| `sort` | `popularity` (default), `stars`, `name` |
| `by` | author's handle (after the account feature) |
| `offset` | default 0; groups of 8 |

```json
{ "total": 214, "matching": 4,
  "programs": [{ "id": "uuid", "name": "UL UFB Hypertrophy", "description": "…",
    "tags": ["Hypertrophy", "Upper/lower", "Intermediate"], "average": 4.6, "copies": 862,
    "weeks": 8, "daysPerWeek": 4, "author": { "handle": "@coach", "deleted": false } }] }
```

### `GET /hub/tags?q=pow`

`{ "tags": ["Powerlifting", "Powerbuilding", "Power endurance"] }`, from public programs only, at
most 8. An empty `q` returns the most used.

### `PUT /programs/:id/rating` `{ "stars": 4 }` and `DELETE /programs/:id/rating`

Both return the new `stats`. 403 for the owner and for private programs the caller can open.

## Coaching (`coaching` module)

| Route | Who | Result |
|---|---|---|
| `POST /programs/:id/coaching/end` | coach or trainee | 200 `{ newOwnerEmail }`; 409 `COACHING_ENDED` if already ended |
| `POST /programs/:id/coaching/dismiss-notice` | new owner | 204, also when already dismissed |
| `GET /coaching/trainees` (changed) | coach | adds `requests: [{ id, handle, createdAt }]`; `isCoach` unchanged |
| `GET /coaching/reviews/:handle` | anyone | `{ reviews }`, those after the first 4; empty when switched off |
| `PUT /coaching/reviews/:handle` `{ stars, text }` | eligible trainee | 200; 403 below 28 days |
| `DELETE /coaching/reviews/:handle` | author | 204 |
| `POST /coaching/requests` `{ handle }` | user | 201 `{ id }`; 403 not allowed; 409 `REQUEST_PENDING` |
| `DELETE /coaching/requests/:id` | requester | 204, also when already cancelled; 409 `REQUEST_RESOLVED` once answered |
| `POST /coaching/requests/:id/accept` `{ programId }` | coach | 200 `{ coachedCopyId }`; 409 `REQUEST_RESOLVED` |
| `POST /coaching/requests/:id/decline` | coach | 204; 409 `REQUEST_RESOLVED` |

`DELETE /programs/:id/shares/:shareId` keeps ending coaching for the coach.

`POST /programs/:id/shares` answers 409 `COACHING_ACTIVE`, "End coaching before changing their
access.", for `FULL` or `VIEW_COPY` to the trainee being coached on that program (FR-037b).

Not a route: `endCoachingForDeletedAccount(tx, userId)`, exported for the account feature.

## Users (`users` module)

### `GET /profiles/:handle`

404 "Profile not found." for unknown and deleted alike.

```json
{ "handle": "@coach", "displayName": "Coach Rivera", "pictureUrl": null, "bio": "…",
  "joinedAt": "2025-03-04T10:00:00.000Z", "publicPrograms": 6,
  "coach": { "activeTrainees": 12 },
  "featured": [],
  "reviews": { "average": 4.8, "count": 23, "breakdown": [18, 3, 1, 1, 0], "first": [] },
  "viewer": { "own": false, "canRequest": true, "requestId": null,
              "canReview": false, "reviewProgram": null, "review": null } }
```

- `coach` is null without active trainees. `featured` is null when switched off. `reviews` is null when
  switched off, or for someone with neither trainees nor reviews.
- `viewer.reviewProgram` is the program a review would name, so that the trainee sees it before sending.
  Null when `canReview` is false. `viewer.canRequest` is false while a request is pending.
- With reviews off, `viewer.canReview` is false and `viewer.review` null.
- Email, phone number and private programs are never present, nor their counts.
- `featured` items are Hub cards without `author`.
