# First failure of the history hash tests (T094)

Run on 2026-12-27 in Docker Compose, before any change to the code: the tests of T091 to T093 on the
code of commit `2256fa7`. 10 new or extended tests failed and the other 30 in these files passed.

| Test | Reason |
|---|---|
| `hash.test.ts` | the hash ignores the program's id |
| `programs`, `copy` and `shares.test.ts` | the second identical program is answered with a 500: unique constraint on `hash` |
| `rehashHistory.test.ts`, all 6 | `UpgradeStep` and `rehashHistory` do not exist yet |

```text
FAIL  tests/programs.test.ts > programs > creates identical programs, each with its own history, but publishes only one (009 FR-013a, FR-011)
Error: expected 201 "Created", got 500 "Internal Server Error"
FAIL  tests/shares.test.ts > sharing > assigns a program without weeks to two trainees (009 FR-013a)
Error: expected 201 "Created", got 500 "Internal Server Error"
FAIL  tests/copy.test.ts > copy to my programs (FR-006) > copies a program without weeks more than once (009 FR-013a)
Error: expected 201 "Created", got 500 "Internal Server Error"
FAIL  tests/hash.test.ts > history hash > changes with the program, content, owner or previous hash (R-08)
AssertionError: expected 4 to be 5 // Object.is equality
FAIL  tests/rehashHistory.test.ts > one-time recalculation of history hashes (009 FR-013b, R-08) > is done at once on a new installation
TypeError: Cannot read properties of undefined (reading 'deleteMany')

API log: Unique constraint failed on the fields: (`hash`)
```
