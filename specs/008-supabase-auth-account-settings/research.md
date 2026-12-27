# Research: Supabase Authentication, Account Settings and Loading Skeletons

Checked on 2026-12-24 against the source of Supabase Auth **v2.200.0** (released 2026-12-17) and a
throwaway container of `supabase/gotrue:v2.200.0` on `postgres:17`. "Tested" means it was run there.
"Read" means it comes from the source only. "Auth" below means the Supabase Auth server.

## R1. What this version supports

| Need | Result |
|---|---|
| Keep user ids and argon2 passwords | Tested. `POST /admin/users` takes `id` and `password_hash`. Hashes made by `@node-rs/argon2` log in, 8 and 120 character passwords included |
| Emails ignoring letter case | Tested. `Ana@Example.com` is stored as `ana@example.com` |
| Reserve and block deleted users | Tested. `ban_duration` blocks login and any open session, and the email stays taken |
| Links and codes single use, newest only | Tested. A used or replaced link gives `otp_expired` |
| Email change only to the new address | Tested with `SECURE_EMAIL_CHANGE_ENABLED=false` |
| Phone change and recovery by text | Tested with test codes. An unknown number gives `otp_disabled` |
| Authenticator app, 10 recovery codes, single use | Tested. Both raise the session to `aal2` |
| Passkey or security key as second step | Enrol and challenge tested; the browser ceremony is read. These are WebAuthn *factors*, not the passwordless `/passkeys` routes |
| Text message as second step | Enrol tested; sending needs a provider or the send SMS hook (read) |
| View recovery codes again | **Not supported**: hashes only. Spec updated (FR-058) |
| Keep other devices signed in after a password change | **Not supported**: tested, they always end. Spec updated (FR-066) |

Found while implementing (T009): the send SMS hook as a Postgres function works for phone and
second-step codes. When two accounts have a pending change to the same number, verifying it can
answer 403, so tests use a fresh number each time, and the phone story must handle that answer.

Found while implementing US6 (tested): the 403 above does not end when the first code expires, nor
after `PUT /admin/users/{id}` with an empty phone. Auth only looks at the first account that asked for
the number. An account that asked first and never confirmed therefore keeps later accounts from
confirming that number. The API cannot tell this from a wrong code and answers the same
(`link_expired`). No fix is built.

## R2. The API stands between the browser and Auth

- **Decision**: the browser only talks to our API. The API calls Auth over the Compose network and
  keeps the access and refresh tokens in two httpOnly, SameSite=Lax cookies.
- **Rationale**: R-14, the neutral recovery answer, alerts, identity confirmation and the message for
  users who were not moved all need server rules that Auth does not have. Tokens never reach page
  scripts, the CSRF rule (`requireJson`) stays, and `ReauthDialog` keeps working because login
  only changes cookies. Auth needs no public port.
- **Alternatives**: `@supabase/supabase-js` in the browser (exposes Auth, moves those rules to code a
  user can bypass); `@supabase/auth-js` in the API (built around one stored session per client; about
  20 plain HTTP calls are clearer). A small `fetch` client is used, with no new dependency.

## R3. Verifying the session on every request

- **Decision**: `requireAuth` calls `GET /user` on Auth with the access token, then loads our `User`
  and rejects it when `deletedAt` is set. It reads `aal` from the token Auth just accepted: a user
  with a verified factor and an `aal1` token gets 401 with code `second_step_required`.
- **Rationale**: tested, `GET /user` fails at once for ended sessions and blocked users. A local
  signature check would accept an ended session for up to an hour, against FR-028 and SC-006.
- An expired access token is refreshed once. Parallel requests share one refresh per token in the
  API, and `REFRESH_TOKEN_REUSE_INTERVAL=10` covers the rest.
- Sessions last 7 days since the last use (`SESSIONS_INACTIVITY_TIMEOUT=168h`, cookies renewed).
- If the email or phone in the answer differs from ours, ours is updated. This repairs a change
  interrupted between the two systems.
- **Measured** (2026-12-26, T106, median of 50 on Compose): `GET /api/auth/me` took 23.8 ms and
  `GET /api/auth/config`, which has no session check, 0.8 ms.
- **Alternative**: caching the answer for some seconds. Rejected until a real slowness is measured.

## R4. Database for Auth

- **Decision**: schema `auth` in the existing database. A one-shot Compose service `auth-setup`
  creates the schema and a `postgres` role without login, if missing, before Auth starts.
- **Rationale**: tested, Auth's migrations fail without either. A script in the image's init folder
  would not run on existing volumes. One database keeps `pg_dump` backups complete.
- Prisma manages only `public` and never touches `auth`. Our code never reads or writes `auth` tables,
  so a hosted project works through configuration.

## R5. Emails

- **Decision**: the API sends every email with `nodemailer` over SMTP. It gets links and codes from
  `POST /admin/generate_link`, which returns the token and sends nothing (tested for signup, recovery
  and email change). Development uses Mailpit in Compose as inbox.
- **Rationale**: the alerts of account deletion and two-factor removal are ours anyway, so there is
  one mailer, one look and one place for the links. Auth needs no SMTP settings nor templates.
- A failed alert is logged and does not undo the change.
- **Alternative**: Auth's own emails and notifications. They need templates served over HTTP and do
  not cover every alert of FR-082.

## R6. Registration

- **Decision**: `POST /auth/register` checks our `User` table first (R-14). If Auth holds an
  unconfirmed user with that email, it is deleted there and created again by `generate_link`. Our
  `User` row is created when the link is confirmed.
- **Rationale**: tested, creating again makes the second password the valid one. Without the delete,
  the first person's password would survive. An unconfirmed registration is not an account, so
  removing it does not break R-10.
- If creating our row fails after confirmation, `requireAuth` creates it on the next request.

## R7. Google

- **Decision**: the API runs Google's redirect flow itself (state, nonce, PKCE), exchanges the code,
  and passes the resulting `id_token` to Auth's `id_token` grant, or with `link_identity` to link.
- **Rationale**: Auth links accounts with the same confirmed email automatically (read, in
  `DetermineAccountLinking`), which FR-049 forbids. Its option to isolate Google marks those users as
  SSO, which blocks setting a password later. Holding the `id_token` first lets us decide:

| Google id known to us (`User.googleSub`) | Email in `User` | Result |
|---|---|---|
| yes | any | sign in |
| no | yes, deleted included | refuse; nothing is sent to Auth |
| no | no | delete any unconfirmed registration, create account, primary = Google |

- Google receives the SHA-256 of the nonce, in hexadecimal, and Auth receives the original value (read:
  Auth hashes what it gets and compares it with the token). The same value in both always fails.
- An unverified Google email is refused. After the grant, the returned user id must be the expected
  one; otherwise the link is undone and the sign-in refused.
- Signing in again while editing opens Google in a popup, so the page and its draft stay (FR-029).
- **Testing**: Auth checks Google's real signature, so automated tests replace the Google exchange and
  the grant at the client boundary. One manual pass with real credentials is in the quickstart.
- The callback address is built from the public address of the app (R19).

## R8. Setting a first password

- **Decision**: after `PUT /user` with the password, the API calls `PUT /admin/users/{id}` with the
  same confirmed email, which creates the missing email identity (read).
- **Rationale**: Auth refuses to unlink Google without a second identity. The configuration flag that
  does the same may not be available in a hosted project.
- A phone also counts as an identity in Auth, so our own check protects the last method: Google can
  only be unlinked when `User.hasPassword` is true.
- Unlinking can make Auth take the email of a remaining identity (read). The API sets the account's
  current email again right after, so the repair in R3 never copies a wrong one.

## R9. Password rules

- **Decision**: rules live in `packages/shared` (12 characters, a number or symbol, 72 bytes at most)
  and run in the form and the API. The breach check runs in the API against Have I Been Pwned, sending
  only the first 5 characters of the SHA-1, with a 2 second limit; any failure accepts the password.
  Auth also gets `PASSWORD_MIN_LENGTH=12`.
- The breach requirement shows as not yet known, as drawn, until the form is sent.
- **Alternative**: Auth's own check. It also runs on every login, with a 5 second limit.

## R10. Recovery

- The request always answers 202 at once and works afterwards, so neither text nor time shows if the
  account exists (FR-062).
- Opening the link exchanges it for a session kept in a separate `pb_recovery` cookie, valid until 1
  hour after the email was sent. The user is not signed in until the password is set, and reloading
  the page still works.
- A user with two-factor passes the second step on that session. Auth enforces it too (tested).
- After the update the recovery session becomes the normal one.
- The account is looked up in our `User` by email or `phone`. Auth cannot search by phone, and it
  would send a text to a blocked user (read), so nothing is sent unless our row is active.
- By text: `POST /otp` without creating users, then code and password together. The masked number is
  shown only when the person typed the number.

## R11. Two-factor details

- Text message uses the account's confirmed phone. When the phone changes, the factor's number is
  updated through the admin route.
- When the first factor is verified, Auth ends every other session (read). FR-088 tells the user.
- Recovery codes are created right after the first factor is verified and shown once.
- Confirming identity: the password travels with the request itself. The API checks it with a normal
  password login in Auth and ends that extra session at once. Google users go through Google
  again and get a signed cookie, valid 5 minutes, for one action and one session.
- `@simplewebauthn/browser` runs the passkey dialogs in the browser.
- Found while implementing US7 (tested): removing a factor, or replacing the recovery codes, lowers
  every session that was verified with it to `aal1`. The API refreshes its tokens at once, so the
  second step is asked right away instead of at the next hourly refresh. Removing the last factor
  also removes the recovery codes. Codes are checked at `POST /factors/recovery-codes/verify`.
  Unproven factors stay behind and keep their name taken, so they are deleted before a new setup.

## R12. Removing two-factor after 7 days

- **Decision**: no background job. The due date is stored, and the removal is applied the next time it
  matters: at login with password or Google, when a recovery link or code is used, at the second step,
  or when Security loads. One function does it, called before asking for the second step. The email is sent then.
- **Rationale**: the result is the same for the user, because two-factor only acts at those moments.
  The worker app does not exist; adding it for one timer brings a service with no visible gain.
- **Consequence**: the "was removed" email goes out at that moment, not exactly on day 7.
- **Alternative**: the worker with Agenda (constitution stack). Revisit when the worker exists.

## R13. Moving existing users

- **Decision**: `prisma/moveUsersToSupabase.ts` runs at API start, after the migrations, like the
  existing `backfillPerformedAt.ts`. Per user without `authLinkedAt`: create in Auth with the same id,
  hash and confirmed email, blocked when deleted; on "already exists", accept only the same id and
  email. It never sends a password to an existing user.
- It prints moved, already linked and failed, lists the failures by user id and reason, and exits 0 so
  the app opens (FR-084). Two emails equal ignoring case both fail.
- When no user is left unlinked, all `passwordHash` values are set to null. The column is dropped in a
  later feature, because `0008` belongs to the hub.
- It also blocks in Auth any deleted user that is not blocked yet, which finishes a deletion that was
  interrupted.
- A failed user who logs in is checked against the old hash, only to choose the message.
- Migration `0007` drops the `session` table, so open sessions end (FR-040).

## R14. Handles

- Stored without "@", unique on `lower(handle)`. Migration `0007` fills them in SQL, oldest account
  first; on a collision it adds the lowest number that no one has or will get from their own email.
- New accounts follow the same rule in the API, trying again if two arrive together.

## R15. Deleting an account

- **Decision**: one database transaction sets `deletedAt` and settles coaching. Afterwards the API
  blocks the user in Auth.
- **Rationale**: our database is what `requireAuth` checks, so the account is closed everywhere at once
  even if Auth cannot be reached; R13 blocks it later.
- Coaching is settled by `endCoachingForDeletedAccount` (feature 009), which ends every link as coach
  and as trainee. A former coach keeps read access through the end reason of the share, so this
  feature stores no former coach of its own. R-06 stays at three levels because this is not a share.
- The trainee list, the coach's dashboard and `getProgramAccess` already handle this (009).
- Found while implementing US8 (tested): sharing a program while one of the two accounts was being
  deleted could start coaching that nobody would settle. Sharing now locks both user rows, so one waits
  for the other. When coach and trainee delete at the same moment, the second skips what the first ended.

## R16. Limits on attempts

- **Decision**: counters in the API's memory. Codes and messages: 5 wrong codes in 15 minutes, one
  message per 60 seconds and 5 per hour.
- In recovery, a visible "wait" depends only on the email or number typed. A second counter per account
  stops sending without changing the answer, and a code over the limit answers like a wrong code.
- Passwords (FR-086): from the third wrong one in a row, the next attempt waits 1 second, doubling up
  to 30. The count is kept by typed email plus the caller's address, attempts of the same pair run one
  at a time, and a right password clears it. Somebody else's attempts never delay the owner.
- The caller's address comes from the proxies in front of the API: exactly one, Vite, unless
  `PROXY_HOPS` says otherwise (R19).
- Accepted limit: guesses spread over many addresses are not slowed. The breach check and two-factor
  cover part of that.
- **Rationale**: every call reaches Auth from the API's address, so Auth's limits by address do not
  help. There is one API process. A restart clears the counters, which is acceptable.

## R17. Profile pictures

- Same approach as exercise images: type from the first bytes, a random name, kept in
  `/uploads/profiles/<userId>/`. `image-size` reads the dimensions. The picture is not resized;
  the browser crops it to a circle.
- The file is written first, then the row; the old file is deleted only after success.

## R18. Tests

- API tests need a real Auth server but must not touch development users. A Compose profile `test`
  adds `auth-test`, on the test database, and a `test` service to run the suites.
- The hosted project is not tried in this feature, because it needs an external account. The client
  sends the `apikey` header that hosted projects expect (from general knowledge, not tested).
- Text codes are read in tests through Auth's send SMS hook as a Postgres function that writes to a
  table of the test database. Emails are read from Mailpit's HTTP API.

## R19. Public address

- **Decision**: two Compose variables set the one public address (FR-089), and a third counts the
  proxies in front of it: `APP_URL`, by default
  `http://localhost:5173`, for the Google callback, email links and Auth's own addresses, and
  `APP_HOST`, by default `localhost`, for the passkey domain and the host that Vite accepts. Compose
  cannot take the host out of a URL, so it is a second variable.
- `PROXY_HOPS`, by default 1, is how many proxies the API trusts. `tailscale serve` is one more, so it
  needs 2: with 1, every device behind it would share one caller address, and wrong passwords on one
  would delay the others (FR-086). Tried with made-up headers: Vite adds to `X-Forwarded-For`, and
  2 hops tell devices apart. The owner did the pass through the real `tailscale serve` (T111).
- The API checks `APP_URL` when it starts: an address with no path, HTTPS unless the host is localhost.
  With any other it stops and says why.
- Cookies are Secure when `APP_URL` is HTTPS, and always in production.
- Accepted limit: with 2 hops, a caller who reaches port 5173 directly can make up its address and
  avoid the password delay. This is a development setup; the variable stays at 1 without a proxy.
- To use the app from another device in development, `tailscale serve` gives the machine an HTTPS name,
  `https://<machine>.<tailnet>.ts.net`, that only the tailnet can reach.
- **Rationale**: with a fixed localhost, Google sends the browser of another device to that device
  itself. Google refuses IP addresses and plain HTTP in callbacks, except for localhost, and browsers
  allow passkeys only on HTTPS or localhost, so the Tailscale IP cannot be used.
- **Consequences**: one address works at a time. The `pb_google` cookie belongs to the address where
  sign-in started, so starting on another one fails. A passkey belongs to its domain, so those made
  under another address stop working and must be added again.
- The `test`, `auth-test` and visual check services stay on localhost, whatever `docker/.env` says.
- **Alternative rejected**: taking the address from each request. The API would have to trust the
  `Host` header when it writes links in emails, and passkeys would still need one domain.
