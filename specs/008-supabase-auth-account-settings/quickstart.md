# Quickstart: Validate Feature 008

Everything runs in Docker Compose (R-01), from the repository root. Back up first when the data
matters; this version moves users one way:

```bash
docker compose -f docker/docker-compose.yml exec db pg_dump -U pwr pwr_bldr > backup.sql
```

## 1. Tests

```bash
docker compose -f docker/docker-compose.yml run --rm --build test pnpm -r typecheck
docker compose -f docker/docker-compose.yml run --rm test pnpm -r test
```

The `test` service starts its own Auth server on the test database.

## 2. Run

```bash
docker compose -f docker/docker-compose.yml up --build
```

App: <http://localhost:5173>. Inbox: <http://localhost:8025>. No account or key is needed.

## 3. Moving users (US1)

Start the previous version, create users A and B with programs and a coached copy, and mark a third
as deleted in the database. Then start this version.

| Check | Expected |
|---|---|
| API log | "Moved 3, already linked 0, failed 0" |
| Restart the API | "Moved 0, already linked 3, failed 0" |
| A logs in with the old password | works; programs, shares and history unchanged |
| Deleted user logs in or registers | rejected |
| Two emails that differ only in case | both listed as failed; the app opens; old hashes are kept |

**Result, 2026-12-24** (T030): passed, on a separate Compose project whose database was made by the
previous version (commit `e3186e9`): 3 users, one deleted, a coached copy. The first start printed
"Moved 3, already linked 0, failed 0" and the restart "Moved 0, already linked 3, failed 0".
Programs, shares and history were identical before and after; the old passwords logged in; the
deleted user could neither log in nor register. Two added emails differing only in case were both
listed as failed, the app opened and their hashes were kept.

## 4. Main flows

| Flow | Expected |
|---|---|
| Sign up, open the email | "Check your email", then the program list |
| Sign up twice with an unconfirmed email | only the second password works |
| Forgot password, known and unknown email | same answer; only one email in the inbox |
| Open the link twice | second time "This link has expired" |
| Two browsers, reset in one | the other is signed out |
| End the session in Auth while editing, save | log in dialog, draft saved |
| Profile: save picture, handle, bio | session bar and trainee list change |
| Second handle change | blocked, with the date |
| Set up an authenticator app | 10 codes shown once; next login asks a code |
| "Lost all your methods?" | email, 7-day date in Security, cancel works |
| Same, with `removeAt` set to the past in the database | next login has no second step; email sent |
| Coach deletes account | each trainee owns their copy |
| Trainee deletes account | the coach opens the copy read only, with the notice |

**Result, 2026-12-26** (T106), on clean Compose projects with no `docker/.env`: every row passed in a
scripted browser, waiting a minute between the two sign-ups of one address. The script waited past
the same minute before the second removal email. Section 3 also passed again from `e3186e9`, with
the two emails differing only in case listed as failed; program, share, history and user counts and
the history hashes were unchanged. The app answered in 0.8 s for password recovery (SC-004) and 1.7 s
for authenticator setup (SC-005). The project owner then did both on the rebuilt app, each in under
3 minutes.

One failure outside this feature: sharing a program that was never saved, at trainee level, answers
500, because the copy's history hash collides with the original's. `e3186e9` does the same.

**Deleted accounts and the Hub** (FR-074): deleting an account changes nothing in its public programs,
and the Hub (009) goes on listing them; `deleteAccount.test.ts` checks it. The public profile page and
reviews do not exist yet: when 009 builds them, it must hide those of a deleted account (FR-073).

## 5. Optional services

Set these in `docker/.env` before `up`. Without the Google or text message ones, their buttons are
disabled.

| Service | Variables |
|---|---|
| Google | `GOOGLE_ENABLED=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`; redirect `http://localhost:5173/api/auth/google/callback` |
| Another address (T110) | `APP_URL`, `APP_HOST`, `PROXY_HOPS`; see [From another device](#from-another-device) |
| Text messages | `SMS_ENABLED=true`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGE_SERVICE_SID` |
| Hosted Supabase | `SUPABASE_AUTH_URL`, `SUPABASE_SERVICE_KEY`, plus the settings listed in the README |

Manual pass with Google (cannot be automated, [research R7](research.md#r7-google)): link, log in,
unlink, sign in with an email that has an account (refused), register with a new one, set a password,
sign in again from the editing dialog.

**Done** by the project owner (T070), with real credentials. On 2026-12-24 linking and then logging in
with the linked account passed. On 2026-12-26 so did signing in again from the editing dialog (the
unsaved change was kept), registering with a new account, setting a password, unlinking the identity
Auth had created, and the refusal for an email that has an account.

### From another device

One address works at a time ([research R19](research.md#r19-public-address)). With Tailscale:

1. Turn on HTTPS certificates in the tailnet's DNS settings.
2. Add `https://<machine>.<tailnet>.ts.net/api/auth/google/callback` to the Google client's redirect
   addresses.
3. Set `APP_URL=https://<machine>.<tailnet>.ts.net`, `APP_HOST=<machine>.<tailnet>.ts.net` and
   `PROXY_HOPS=2` in `docker/.env`.
4. Run `tailscale serve --bg 5173`, then `docker compose -f docker/docker-compose.yml up -d --build`.

| Check, from another device on the tailnet | Expected |
|---|---|
| Log in with Google | returns to the same address, signed in |
| Forgot password, open the email link | the link has that address and works |
| Add a passkey, log in with it | works; passkeys made on localhost do not |
| Four wrong passwords on one device, then the right one on another | the second logs in with no wait |
| Remove the three variables, `up` again | localhost works as before |

**Done** by the project owner (T111).

## 6. Visual check

```bash
pnpm visual:008
```

Exit code 0 only when every difference is fixed or accepted. It must fail on every frame before the
screens exist. Then the design owner reviews `frames/` and accepts each screen (SC-011).
