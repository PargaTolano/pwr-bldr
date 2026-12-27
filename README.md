# pwr-bldr

Build training programs from weeks, days, blocks, exercises and sets, with calculated working
weights and RPE. Everything is reordered by dragging, and you can add your own exercises with images.
Programs can be shared, coached or published on the Hub, and every set records whether it was
completed. Accounts are handled by Supabase Auth, which runs beside the app.

## Weight and %1RM

In a block with both a weight and a percentage column, type either one and the other is calculated
from the exercise's 1RM. The value you typed stays when the 1RM changes. RPE is then calculated
from the weight and reps unless you type your own.

## Sharing and coaching

Owners share a program by email from its page (Share, in viewing mode) at one of three levels:

- **Full permissions**: the other user edits the same program, but cannot share or delete it.
- **View and copy only**: the other user can read it, and copy it into their own programs
  while it is public.
- **Trainee**: a separate copy is made that you own and coach. The trainee records each set's
  status (Pending, Completed, Attempted), notes on attempted sets, and what they performed in
  the columns you mark *Feedbackable*.

Either side can end coaching. The copy then belongs to the trainee, private and with everything
recorded in it, and the coach no longer sees it. Deleting an account ends its coaching the same way.

The program list has four tabs: All, Owned, Shared and Coached. In editing mode, weeks, days and
blocks can be duplicated.

## Public programs and the Hub

Programs are private until their owner chooses Public while editing. Every signed-in user can then
find the program on the Hub, view it, copy it and rate it with 1 to 5 stars. They get the plan only:
no results, set notes or 1RMs, and no values calculated from a 1RM. Nothing is visible without a
session.

Only its owner can copy a private program, whoever else it is shared with. Copies made while it was
public stay with the people who made them. An owner cannot publish the same plan twice.

The Hub searches by name, filters by tag and sorts by copies, stars or name.

## Profiles

Each user has a profile at `/@handle`, for signed-in users, with their picture, bio and most copied
public programs. A coach's profile also has their rating and reviews. A trainee coached for 28 days
or more can leave one review. Users can ask for coaching there; the coach accepts with a program, or
declines, under Trainees. Featured programs and requests can be switched off in your account.

## Run

Docker with Compose v2 is all you need.

```bash
docker compose -f docker/docker-compose.yml up --build
```

Open <http://localhost:5173>. The API listens on port 3000. The first build downloads the
exercise dataset (pinned to one commit); after that nothing outside Compose is needed, except the
optional services below. The credentials in `docker/docker-compose.yml` are for development only.

Every email the app sends (confirmation, password recovery, security alerts) goes to a local inbox
at <http://localhost:8025>. Nothing leaves your computer unless you set another SMTP server.

## Accounts

Sign up with an email and a password of at least 12 characters with a number or a symbol, then open
the link in the inbox. A forgotten password is recovered by email, or by text message when that is
set up. Under your account you can edit your profile, change your password, email and phone, link
Google, add a second step (authenticator app, passkey or text message, with recovery codes) and
delete your account. Deleting is permanent: the email and handle cannot be used again.

## Optional services

Put these in `docker/.env` and run `up` again. Without the Google or text message ones, their
buttons are shown disabled.

| For | Variables |
|---|---|
| Google sign-in | `GOOGLE_ENABLED=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Add `http://localhost:5173/api/auth/google/callback` to the client's redirect addresses |
| Text messages (Twilio) | `SMS_ENABLED=true`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGE_SERVICE_SID` |
| Another SMTP server | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` |
| Another address | `APP_URL`, `APP_HOST`, `PROXY_HOPS` (below) |

### From another device

The app works at one address at a time, `http://localhost:5173` unless you set another:

- `APP_URL`: the full address people open, such as `https://machine.tailnet.ts.net`. Anything
  other than localhost must be HTTPS, or the API does not start.
- `APP_HOST`: its host name, without scheme or port. Passkeys belong to this name, so one made on
  localhost does not work elsewhere.
- `PROXY_HOPS`: how many proxies are in front of the API, 1 by default (the web server). Behind
  `tailscale serve` it is 2. A wrong number lets one person's wrong passwords delay others.

The Google redirect address is then `$APP_URL/api/auth/google/callback`. Section 5 of
`specs/008-supabase-auth-account-settings/quickstart.md` walks through it with Tailscale.

### A hosted Supabase project

Set `SUPABASE_AUTH_URL` (`https://<project>.supabase.co/auth/v1`) and `SUPABASE_SERVICE_KEY` (the
service role key; keep it secret). Programs, profiles and files stay in this app's database. This
has not been tried against a hosted project. Give the project the settings the local Auth server has
(`x-auth-env` in `docker/docker-compose.yml`):

- Site URL and redirect addresses: `APP_URL`.
- Email and password sign-in, email confirmation on, minimum password length 12.
- One-time codes: 6 digits, valid for 1 hour, for email and text messages.
- "Secure email change" off: the app confirms the new address and alerts the old one itself.
- Sessions: access tokens last 1 hour, sessions end after 7 days unused, refresh token reuse
  interval 10 seconds.
- Manual identity linking on.
- Multi-factor: authenticator app, WebAuthn (relying party ID `APP_HOST`, origin `APP_URL`) and
  recovery codes on; phone too if text messages are used.
- Google and Twilio credentials, if you use them, set in the project as well as in `docker/.env`.

## Data

Two Docker volumes keep your data: `db-data` (the database) and `uploads` (exercise images,
mounted at `/uploads`). Removing them (`down -v`) deletes it.

Upgrading from the version before set tables converts existing programs in one direction only.
Back up `db-data` first if the data matters:

```bash
docker compose -f docker/docker-compose.yml exec db pg_dump -U pwr pwr_bldr > backup.sql
```

The conversion stops, changing nothing, if an exercise has a Sets value over 100. Mark the
failed migration as rolled back with the command below, lower the value using the previous
version, then start this version again:

```bash
docker compose -f docker/docker-compose.yml run --rm api \
  pnpm exec prisma migrate resolve --rolled-back 0002_sets_custom_exercises
```

Upgrading to linked weight and %1RM (migration `0003`) also changes saved programs, so back up
first. Where a set had both a typed weight and a typed percentage, the percentage is kept and the
weight is recalculated. Each changed program gets one history entry; earlier states stay.

Upgrading to sharing and set status (migration `0004`) adds fields with defaults (every set
Pending) and gives each program one history entry for the new shape. Back up first. An editing
session left open during the upgrade will be asked to reload once.

Upgrading to the Hub and profiles (migration `0008`) makes every existing program private, counts the
copies already made and shows no notice for coaching that ended before. It adds no history entries.
Back up first.

Upgrading to history hashes with the program's id (migration `0009`) recalculates the hash of every
history entry once and changes nothing else in it. Back up first. If a history was altered outside the
app, the API does not start and its log names the program and entry; no hash has changed. Restore an
intact backup from before the alteration, or start the previous version again. Once the upgrade has
succeeded, going back to an earlier version needs the backup: it cannot check the new hashes.

### Moving to accounts in Supabase Auth

Upgrading from a version with its own login (migrations `0007` and later) moves users one way, so
back up first with the command above. When the API starts, it creates each user in Auth with their
old password and prints `Moved N, already linked N, failed N`; restarting is safe. A user who could
not be moved is listed with the reason and keeps the old password until the cause is fixed and the
API is restarted. Everyone is signed out once. Deleted users stay unable to sign in.

## Test

```bash
docker compose -f docker/docker-compose.yml run --rm --build test pnpm -r typecheck
docker compose -f docker/docker-compose.yml run --rm test pnpm -r test
```

The `test` service starts its own Auth server on the test database. Rebuild (`--build`) after
changing code: the source is copied into the image. `pnpm visual:008` and `pnpm visual:009` compare
the screens with their design frames.

## Layout

- `apps/api`: Express API; calculations in `src/lib/calc`, history hashing in `src/lib/hash`
- `apps/web`: React app
- `packages/shared`: Zod schemas used by both
- `prisma`: schema, migrations and the exercise seed

Specifications are in `specs/`, one folder per feature.
