# pwr-bldr

Build training programs from weeks, days and blocks, with calculated working weights and RPE.

## Run

Docker with Compose v2 is all you need.

```bash
docker compose -f docker/docker-compose.yml up --build
```

Open <http://localhost:5173>. The API listens on port 3000. The first build downloads the
exercise dataset (pinned to one commit); after that nothing outside Compose is needed.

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

Specifications are in `specs/001-program-builder-core/`.
