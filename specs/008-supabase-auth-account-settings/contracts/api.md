# API Contract: Feature 008

All routes sit under `/api`. Bodies are JSON unless stated. Schemas live in
`packages/shared/src/schemas/auth.ts` and `account.ts`. Errors keep the shape
`{ message, fieldErrors?, code? }`; `code` is new and only set where listed.

**Access levels**: *public*; *half* (right password, second step missing); *full* (complete session).
Every route not listed here needs *full*.

| Status | Code | Meaning |
|---|---|---|
| 401 | — | No session, ended session or deleted account |
| 401 | `second_step_required` | *half* session on a *full* route |
| 403 | `email_not_confirmed` | Right password, email not confirmed |
| 403 | `account_not_moved` | Right password, user failed to move (FR-084) |
| 403 | `confirm_identity` | The action needs identity confirmation |
| 409 | `use_password` | Google email belongs to an account (FR-049) |
| 400 | `link_expired` | Link or code used, replaced or expired |
| 429 | `wait` | Too many codes or messages, never for passwords; `retryAfter` in seconds |
| 409 | `phone_required` | Text message chosen as second step with no confirmed phone |
| 409 | `not_configured` | Google or text messages not configured |

Repeated wrong passwords only make the answer slower (FR-086).

Wrong password, unknown email and deleted account all answer 401 "Email or password is incorrect."

## Session (public unless stated)

| Route | Body → answer |
|---|---|
| `GET /auth/config` | → `{ google: boolean, sms: boolean }` |
| `POST /auth/register` | `{ email, password }` → 202 `{ email, resendAt }`; 409 when the email has an account |
| `POST /auth/register/resend` | `{ email }` → 202, always the same |
| `POST /auth/confirm` | `{ token }` → `{ user }` and cookies; 400 `link_expired` |
| `POST /auth/login` | `{ email, password }` → `{ user }` or `{ secondStep: SecondStep }` |
| `GET /auth/me` | *full* → `{ user: SessionUser }` |
| `POST /auth/logout` | *half* or *full* → 204 |

```ts
SessionUser = { id, email, handle, displayName: string | null, pictureUrl: string | null }
SecondStep  = { methods: { id, type: "totp" | "sms" | "webauthn" }[], recoveryCodes: boolean, phone: string | null /* masked */ }
```

## Google (public)

| Route | Notes |
|---|---|
| `GET /auth/google?purpose=login\|confirm&returnTo=…&popup=1&action=…` | 302 to Google. `confirm` needs *full*. Linking starts with `POST /account/google`, not here. `returnTo` must be a local path. `confirm` names its `action`: `password`, `unlink-google`, `email`, `phone`, `two-factor`, `recovery-codes` or `delete-account` |
| `GET /auth/google/callback` | 302 to `returnTo`, or to `/auth/popup` for popups. Failures add `?error=use_password\|cancelled\|already_linked\|email_unavailable\|failed` |

## Second step (*half* or recovery session)

| Route | Body → answer |
|---|---|
| `GET /auth/second-step` | → `SecondStep` |
| `POST /auth/second-step/challenge` | `{ methodId }` → `{ challengeId, resendAt?, webauthn? }` |
| `POST /auth/second-step/verify` | `{ methodId, challengeId, code? , credential? }` or `{ recoveryCode }` → `{ user }` |
| `POST /auth/second-step/removal` | → 202; emails the confirmation link (FR-079) |
| `POST /auth/two-factor-removal/confirm` | *public* `{ token }` → `{ removeAt }`; 400 `link_expired` |
| `POST /auth/two-factor-removal/cancel` | *public* `{ token }` → 204; 400 `link_expired` |

## Recovery (public)

| Route | Body → answer |
|---|---|
| `POST /auth/recovery` | `{ to, channel: "email" \| "sms" }` → 202 `{ resendAt }`, always the same |
| `POST /auth/recovery/open` | `{ token }` → `{ email, expiresAt, secondStep? }`, sets `pb_recovery`; 400 `link_expired` |
| `GET /auth/recovery` | → same answer, from `pb_recovery`; 400 `link_expired` |
| `POST /auth/recovery/password` | `{ password }` with `pb_recovery` → `{ user }` and session cookies; 401 `second_step_required` |
| `POST /auth/recovery/sms` | `{ to, code, password }` → same as above; with two-factor it sets `pb_recovery` and answers 401 `second_step_required`, and the password is sent again after the second step |

`to` is an email or a phone. When the typed kind and the channel differ, the account is looked up by
what was typed and its other contact is used; the screen never shows that contact.

A wrong code on `/auth/recovery/sms` answers 400 `link_expired` with `fieldErrors.code`: Auth does not
tell a wrong code from an expired one. Choosing the password the account already has succeeds.

## Profile (*full*)

| Route | Notes |
|---|---|
| `GET /account/profile` | → `{ profile: Profile }` |
| `PUT /account/profile` | multipart, header `X-Requested-With: pwr-bldr`: `data` (JSON) and optional `picture` → `{ profile }` |
| `GET /uploads/profiles/:userId/:file` | the picture |

```ts
Profile = { handle, handleChangeableAt: string | null, displayName, bio, pictureUrl,
            showReviews, featurePrograms, acceptTrainees }
data    = { handle, displayName, bio, showReviews, featurePrograms, acceptTrainees, removePicture: boolean }
```

409 with `fieldErrors.handle` "This handle is taken."; 400 with `fieldErrors` for every other rule.
All or nothing (FR-021).

## Security (*full*)

Routes marked ⚿ need identity confirmation: `currentPassword` in the body, or for users without a
password a `pb_confirm` cookie from `GET /auth/google?purpose=confirm`. Otherwise 403
`confirm_identity`. A wrong password gives 400 on `currentPassword`.

| Route | Body → answer |
|---|---|
| `GET /account/security` | → `Security` |
| `PUT /account/password` ⚿ | `{ password, currentPassword? }` → 204. Sets a first password when there is none |
| `POST /account/google` ⚿ | → `{ url }`, Google's address for linking, and sets `pb_google` |
| `DELETE /account/google` ⚿ | → 204; 409 when it is the last method |
| `POST /account/email` ⚿ | `{ email }` → 202 `{ resendAt }`; 409 when taken |
| `POST /account/email/verify` | `{ email, code }` → 204; 400 `link_expired` |
| `POST /account/phone` ⚿ | `{ phone }` → 202 `{ resendAt }`; 409 when taken |
| `POST /account/phone/verify` | `{ phone, code }` → 204; 400 `link_expired` |
| `POST /account/two-factor` ⚿ | `{ type }` → `{ methodId, challengeId, totp?: { qr, secret }, webauthn? }` |
| `POST /account/two-factor/:id/verify` | `{ challengeId, code? , credential? }` → `{ recoveryCodes?: string[] }`, present for the first method |
| `DELETE /account/two-factor/:id` ⚿ | → 204 |
| `POST /account/recovery-codes` ⚿ | → `{ recoveryCodes: string[] }` |
| `DELETE /account/two-factor-removal` | → 204, cancels a pending removal |
| `DELETE /account` ⚿ | → 204, clears cookies |

```ts
Security = {
  email: string, phone: string | null /* masked */,
  methods: { email: { primary, set, changedAt: string | null }, google: { primary, linked, email: string | null } },
  twoFactor: { totp: Method[], sms: Method[], webauthn: Method[], recoveryCodesLeft: number | null, removalAt: string | null }
}
Method = { id, name, createdAt }
```

## Changed routes

- `GET /coaching/trainees*`: `handle` is the stored one and `pictureUrl` is added. Deleted trainees
  whose copy names the caller in `readOnlyCoachId` are included.
- `GET /programs`, `GET /programs/:id`: such copies are listed as coached, with role `FORMER_COACH` and
  `traineeDeleted: true`. Every write and copy answers 403.
- `POST /auth/register` no longer signs the user in.

## Alerts (FR-082, FR-083)

Sent after success, to the current email: password changed or set, phone changed, Google linked or
unlinked, two-factor method added or removed, two-factor removal started or done, account deleted.
Email changed goes to both addresses. A recovered password sends only its confirmation.
