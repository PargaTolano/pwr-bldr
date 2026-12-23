# API Contract: Progress and Coaching

All routes sit under `/api`, require a session (401 otherwise), are read only (GET) and validate
input with the schemas in `packages/shared/src/schemas/progress.ts`. Values are in kg, m, s, W;
the browser converts for display (R-11). Errors follow the constitution: 400 invalid input with
field errors, 401, 404, 500 with a friendly message.

A trainee route for someone who is not the caller's trainee answers **404** "Trainee not found.",
the same as an unknown id (research R7).

## Own progress (`programs` module)

### `GET /progress/exercises`

Exercises with performed sets in the caller's own scope (research R6).

```json
{ "exercises": [{ "exerciseId": "uuid", "name": "Barbell Bench Press",
  "metrics": ["volume", "topSet", "reps"] }] }
```

`metrics` ⊆ `volume | topSet | reps | distance | time | power`, sorted by name.

### `GET /progress`

| Query | Required | Notes |
|---|---|---|
| `exerciseId` | yes | must be in `/progress/exercises`, else 404 "Exercise not found." |
| `granularity` | yes | `day`, `week`, `month` |
| `from` | unless `all=true` | `YYYY-MM-DD` |
| `to` | yes | `YYYY-MM-DD`, after `from` |
| `all` | no | `true` for the All range |
| `timeZone` | yes | IANA name |

```json
{
  "window": { "from": "2026-09-28", "to": "2026-12-20", "previous": { "from": "2026-07-06", "to": "2026-09-27" } },
  "summary": {
    "sessions": 36, "completed": 443, "performed": 483,
    "e1rm": 118.4, "e1rmChange": 14.4,
    "volumeKg": 137600, "volumeChange": 12.1,
    "completionRate": 91.7, "completionChange": 3,
    "rpe": 7.6, "prescribedRpe": 7.4
  },
  "periods": [
    { "start": "2026-12-14", "partial": false, "sessions": 3, "completed": 40, "attempted": 3,
      "e1rm": 118.4, "volumeKg": 13600, "volumeChange": -3.5,
      "topSet": { "weightKg": 102.5, "reps": 5 },
      "totalReps": 210, "distanceM": null, "timeS": null, "powerW": null,
      "rpe": 8.1, "prescribedRpe": 7.8 }
  ]
}
```

`periods` are oldest first (the table reverses them); every period in the window is present.
`previous` is null for All. A window with no performed sets returns the same shape with zero
counts and null values; the UI shows the empty state (FR-030).

## Coaching (`coaching` module)

### `GET /coaching/trainees?today=YYYY-MM-DD&timeZone=…`

```json
{
  "isCoach": true,
  "counts": { "all": 3, "thisWeek": 2, "inactive": 1 },
  "trainees": [
    { "userId": "uuid", "email": "trainee@example.com", "handle": "@trainee", "deleted": false,
      "programs": [{ "id": "uuid", "name": "FB X3" }],
      "lastSessionAt": "2026-12-18T18:12:00.000Z",
      "trainedThisWeek": true, "inactive": false, "completionRate": 92 }
  ]
}
```

Order per data-model (last session, newest first). Filtering and search happen in the browser
over this list (it holds every trainee of the caller). `isCoach` false and an empty list for
non-coaches; the sidenav uses `isCoach` to show "Trainees" (FR-031).

### `GET /coaching/trainees/:traineeId/progress/exercises`
### `GET /coaching/trainees/:traineeId/progress`

Same query and response as the own-progress routes, scoped to the programs the caller coaches for
that trainee, plus:

```json
{ "trainee": { "userId": "uuid", "handle": "@trainee", "email": "trainee@example.com", "deleted": false } }
```

`deleted` drives the R-13 notice on the coach's view.

## Changed behaviour of existing routes

- `PATCH /programs/:id/sets/:setId/feedback` and `PUT /programs/:id/content` set or clear
  `performedAt` per the data-model transitions. Responses are unchanged: `performedAt` is not part
  of program content.
- `POST /auth/logout` is unchanged; the session bar's Log out calls it.
- `GET /auth/me` is unchanged; the handle is derived in the browser from the email.
