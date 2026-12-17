# pwr-bldr

Build training programs from weeks, days, blocks, exercises and sets, with calculated working
weights and RPE. Everything is reordered by dragging, and you can add your own exercises with images.
Programs can be shared and coached, and every set records whether it was completed.

## Weight and %1RM

In a block with both a weight and a percentage column, type either one and the other is calculated
from the exercise's 1RM. The value you typed stays when the 1RM changes. RPE is then calculated
from the weight and reps unless you type your own.

## Sharing and coaching

Owners share a program by email from its page (Share, in viewing mode) at one of three levels:

- **Full permissions**: the other user edits the same program, but cannot share or delete it.
- **View and copy only**: the other user can read it and copy it into their own programs.
- **Trainee**: a separate copy is made that you own and coach. The trainee records each set's
  status (Pending, Completed, Attempted), notes on attempted sets, and what they performed in
  the columns you mark *Feedbackable*. Revoking a trainee share ends coaching and gives the copy
  to the trainee.

The program list has four tabs: All, Owned, Shared and Coached. In editing mode, weeks, days and
blocks can be duplicated.

## Run

Docker with Compose v2 is all you need.

```bash
docker compose -f docker/docker-compose.yml up --build
```

Open <http://localhost:5173>. The API listens on port 3000. The first build downloads the
exercise dataset (pinned to one commit); after that nothing outside Compose is needed.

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

## Test

```bash
docker compose -f docker/docker-compose.yml run --rm api pnpm -r typecheck
docker compose -f docker/docker-compose.yml run --rm api pnpm -r test
```

Rebuild (`--build`) after changing code: the source is copied into the image.

## Layout

- `apps/api`: Express API; calculations in `src/lib/calc`, history hashing in `src/lib/hash`
- `apps/web`: React app
- `packages/shared`: Zod schemas used by both
- `prisma`: schema, migrations and the exercise seed

Specifications are in `specs/001-program-builder-core/`,
`specs/002-sets-sorting-custom-exercises/` and `specs/003-sharing-duplication-completion/`.
