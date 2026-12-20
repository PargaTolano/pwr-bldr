# Quickstart: Validate the Restyle

## Behaviour

```bash
pnpm -r typecheck
pnpm -r test
```

Expected: all pass. Tests that relied on old structure or names are updated, not deleted.

## Appearance

```bash
docker compose -p pwr-bldr-visual \
  -f docker/docker-compose.yml -f docker/docker-compose.visual.yml \
  up --build --abort-on-container-exit --exit-code-from visual
```

Expected: exit code 0 and a report listing every frame with no differences outside
[contracts/ui.md](contracts/ui.md#accepted-differences). Screenshots are written beside the frame
exports for side-by-side viewing. This does not touch the development database or ports.

## Manual

| Scenario | Expected |
|---|---|
| Open every frame's screen next to its export | Indistinguishable apart from data |
| Resize from 390 to 1920 px | No overlap, no sideways page scroll |
| Edit and save a program as owner | Works as before |
| Log values as a trainee | Works as before; no structure controls |
| Use only the keyboard | Every action reachable, focus visible |
| Each row of research.md R6 | The function still works |

To see changes in the normal stack, rebuild it:
`docker compose -f docker/docker-compose.yml up --build`.
