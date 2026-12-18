# Research: Programs UX Redesign — Program List and Program Detail

Feature: [spec.md](./spec.md) · Design reference: [programs-ux-list-detail.md](../../programs-ux-list-detail.md)

All Technical Context items were known from the repository; no NEEDS CLARIFICATION remained. The decisions below settle how the design is carried into the existing web app.

## R1. Theme tokens

- **Decision**: Replace the zinc/oklch variables in `apps/web/src/index.css` with the design's palette and semantic tokens as CSS custom properties on `:root`, exposed to Tailwind v4 through `@theme inline` (`--color-background`, `--color-surface`, `--color-surface-raised`, `--color-surface-sunken`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-primary`, `--color-primary-hover`, `--color-on-primary`, `--color-focus`, `--color-secondary`, `--color-accent`, `--color-success`, `--color-success-subtle`, `--color-warning`, `--color-warning-subtle`, `--color-danger`, `--color-danger-subtle`, `--color-info`). Keep the shadcn variable names (`--background`, `--foreground`, `--card`, `--muted`, `--muted-foreground`, `--primary`, `--primary-foreground`, `--destructive`, `--popover`, `--ring`, `--input`) as aliases of the new tokens so existing `ui/` primitives restyle without edits. Remove `--success-text`, `--info-text` and the `:root` light values (FR-001, 004 FR-013 replaced).
- **Rationale**: The design defines a single dark mode and the app is already dark-only (`<html class="dark">`). Aliasing keeps shadcn components working while every new class uses the design's names.
- **Alternatives considered**: A second Tailwind config file (Tailwind v4 prefers CSS-first `@theme`); a JS token module (duplicates values, not usable from CSS).

## R2. Mixed and alpha colors

- **Decision**: Hard-code the resolved values from the design: Surface raised `#0C3046`, Surface sunken `#08151F`, Success subtle `#0FBF9B24`, Warning subtle `#E0A23C29`, Danger subtle `#E0505E29`, Primary hover `#6ED0B4`, Info `#41AAEF`.
- **Rationale**: The design file stores these as mixes/alphas of palette variables; the resolved hex values are what the frames render. `color-mix()` would work but makes contrast checks harder to reason about in tests.
- **Alternatives considered**: `color-mix(in srgb, …)` (same result, less readable).

## R3. Fonts

- **Decision**: Self-host Inter and JetBrains Mono through `@fontsource-variable/inter` and `@fontsource-variable/jetbrains-mono`, imported once in `main.tsx`; set `--font-sans` and `--font-mono` in `@theme`.
- **Rationale**: Fonts are bundled by Vite and served by the web container, so nothing outside Docker Compose is needed (R-01). A CDN (Google Fonts) would be an outside dependency.
- **Alternatives considered**: Google Fonts link (violates the spirit of R-01, privacy); system font stack (does not match the design).

## R4. Text styles

- **Decision**: Define the 11 text styles as Tailwind utilities with `@utility` in `index.css` (`text-display`, `text-h1`, `text-h2`, `text-h3`, `text-body-lg`, `text-body`, `text-body-strong`, `text-body-sm`, `text-label`, `text-caption`, `text-code`), each setting font family, size, line height, weight and tracking (FR-002).
- **Rationale**: One class per design style keeps components honest and makes the "uses only these styles" rule checkable by grep.
- **Alternatives considered**: Raw `text-sm font-medium` combos (drift from the design).

## R5. Spacing and radius

- **Decision**: Use Tailwind's default 4 px spacing scale (multiples of 4 only; no arbitrary `[]` spacing values). Set `--radius-sm: 4px`, `--radius-md: 8px`, `--radius-lg: 12px` and use `rounded-full` for pills. Shadows: define `--shadow-menu` from Shadow/L and use it only on floating menus (FR-003, FR-004).
- **Rationale**: Tailwind's scale already is the design's 4 px grid; radius tokens map one-to-one.
- **Alternatives considered**: Custom spacing scale (unnecessary).

## R6. Icons

- **Decision**: Use `lucide-react` (already a dependency) at `size={16}` and `strokeWidth={1.5}` through a small `Icon` wrapper default. Mapping: ChevronDown, ChevronRight, Plus, X, Check, Copy, Trash2, GripVertical, MoreHorizontal, Columns2, StickyNote, Minus, Circle, Search, Upload, Image (FR-006).
- **Rationale**: The design's icons are drawn "in the Lucide manner"; Lucide is the shadcn icon library configured in `components.json`.
- **Alternatives considered**: Exporting SVGs from the design (more assets, same look).

## R7. Component inventory

- **Decision**: Restyle existing shadcn primitives in `apps/web/src/components/ui/` (button variants `primary | secondary | ghost | danger` and sizes `md` 32 px / `icon` 28 px; input; checkbox; dialog; table; tabs; tooltip) and add the missing ones as shadcn-style primitives: `badge.tsx` (status/role/progress pill), `toggle-switch.tsx`, `dropdown-menu.tsx` (Radix, for status picker, Columns menu, More menu, select menus), `segmented.tsx` (list filters), `search-field.tsx`, `cell-input.tsx` (set-table input with Empty/Focus/Error/Read-only states). Radix is already installed via `radix-ui`.
- **Rationale**: Constitution requires shadcn/ui components; FR-005 lists the controls.
- **Alternatives considered**: Native `<select>` for status (cannot show icons and the selected check).

## R8. Collapsible sections

- **Decision**: A `CollapsibleSection` component (Radix Collapsible) used by week, day, block and exercise headers. Open state lives in React state keyed by the section's id, held in a `useCollapsed()` hook in `ProgramDetail`; initial state expanded; never written to the draft, the server or local storage (FR-019).
- **Rationale**: Per-visit view state, as clarified. Keying by id keeps the state stable across reorders and duplication; new sections have no entry, so they start expanded.
- **Alternatives considered**: Native `<details>` (harder to style the chevron and keep controlled); local storage (spec says not remembered).

## R9. Progress pills and summaries

- **Decision**: Pure functions in `apps/web/src/lib/programSummary.ts`: `progress(sets) → { done, total }`, `weekSummary`, `daySummary`, `blockSummary`, `exerciseSummary` computed from the program being shown (saved program in viewing mode, draft in editing mode). Feedback updates already patch the query cache, so pills update on status change without a reload (FR-019a, SC-008).
- **Rationale**: Derived data; no API change. Unit tests cover the counts.
- **Alternatives considered**: Server-computed counts (staleness, extra API surface).

## R10. Program list search, counts and summary

- **Decision**: Computed client-side from the existing `GET /programs` list: counts per relation (All = total), header summary "N programs · M you coach" (M = Coached count), search = case-insensitive `includes` on the trimmed name within the selected filter. Search text and filter live in component state only (FR-012, FR-015).
- **Rationale**: The list already returns every program the user can open; volumes are small (tens). No API change, no new filter on the server (003 FR-014 change limited to the UI).
- **Alternatives considered**: Server search endpoint (unneeded for this volume); URL query parameters (spec says not saved).

## R11. Copy naming

- **Decision**: Add `copyName(name: string): string` to `packages/shared/src/schemas/program.ts`, returning `name + " (copy)"`, shortening `name` so the result fits the 100-character `programName` limit (trim the end, then trailing spaces). `copyToMyPrograms` in `apps/api/src/modules/programs/service.ts` passes the new name to `copyProgram` through a new optional `name` parameter; the trainee-share coached copy (`shares/service.ts`) keeps calling `copyProgram` without it, so coached copies keep the original name (FR-015a, FR-015b).
- **Rationale**: One rule used by both copy entry points, which both go through the same endpoint. The limit comes from the shared schema, so it cannot drift.
- **Alternatives considered**: Renaming in the web client after copying (two requests, an extra history entry, and a window where the name is wrong).

## R12. List Duplicate

- **Decision**: The list row's Duplicate icon calls the existing `useCopyProgram()` mutation (`POST /programs/:id/copy`) and invalidates the list query; it is rendered only when the row's relation/level allows copying: `OWNED`, `COACHED`, or `SHARED` with level `FULL` or `VIEW_COPY` (not `TRAINEE`). The server's existing `CAN_COPY` check stays the source of truth (FR-015a, R-04, R-07).
- **Rationale**: Reuses the endpoint, permission and tests that already exist.
- **Alternatives considered**: A new duplicate endpoint (same behavior, more surface).

## R13. Trainee header

- **Decision**: When `access.role === "TRAINEE"`, the header renders no actions and a "Coached by {access.coach}" caption; `access.coach` is already returned by `GET /programs/:id` (FR-016).
- **Rationale**: Matches current permissions; no API change.
- **Alternatives considered**: Hiding the header actions without a note (clarified otherwise).

## R14. Status pill and picker

- **Decision**: Rewrite `SetStatusCell` as a `Badge` trigger plus `DropdownMenu` ("Set status" label, three items with icons, trailing check on the current one). The chevron and the menu render only when the user may give feedback. Remove the row tint and `success-text`/`info-text` classes from `SetTable` (FR-027, FR-029).
- **Rationale**: Radix menu gives keyboard and screen-reader support for free.
- **Alternatives considered**: Native select (no icons).

## R15. Exercise More menu

- **Decision**: In editing mode, the exercise header shows a `DropdownMenu` with "Exercise details" (opens the existing `ExerciseDetailDialog`) and "Remove exercise" (dispatches the existing `removeExercise` draft action). The empty exercise header keeps a Danger icon "Remove" button (FR-018a).
- **Rationale**: Only rearranges existing actions.

## R16. Rounding pill

- **Decision**: Replace `RoundingSelect` and its "Rounded to …" label with a `Badge`-styled trigger reading "Rounding: none" or "Rounding: {step} {unit}" that opens a `DropdownMenu` of None, 1, 1.5, 2, 2.5, 5. It renders only on blocks with a weight column, as 004 FR-026 already requires. The per-weight marker in `SetTable` stays (FR-020).

## R17. Set table layout

- **Decision**: Keep the existing `SetTable` data flow; change presentation only: fixed column widths from the design (Set 56, Status 128, Reps/RPE/Time/Power 64, their Done 80, Weight/Distance 88, Weight/Distance Done 96, %1RM 72, Notes 364, Actions 72), Code style right-aligned numbers, planned values as text in viewing mode, `CellInput` in editing mode and for Done cells, Failure reason box under Attempted rows. Wrap the table in a horizontally scrolling container with `min-width` equal to the sum of columns (FR-024 to FR-030).
- **Rationale**: Behavior from 002–004 is unchanged; only markup and classes change, which limits regression risk (SC-006).

## R18. Responsive behavior

- **Decision**: One breakpoint at Tailwind `md` (768 px): below it, page padding 24/16/32 and 16 px gaps, header button labels hidden visually (`sr-only`) so icons remain with accessible names, summaries and the block rounding pill / day progress pill hidden. Touch targets: on `pointer: coarse`, buttons and icon buttons get a 44 px minimum hit area through padding/`::after` without changing the visual size (FR-007, FR-031).
- **Rationale**: Design has 1440 and 390 frames only; between them layouts flex. The 44 px rule conflicts with 28 px icon buttons visually; an enlarged hit area satisfies both.

## R19. Testing

- **Decision**: Vitest + Testing Library for the web (existing setup). Update tests that assert removed behavior (`statusHighlight.test.tsx` → pill colors/icons and no row tint; `rounding.test.tsx` → pill instead of "Rounded to" label; `programList.test.tsx` → counts, search, Duplicate visibility). Add `collapse.test.tsx`, `progress.test.ts` (summary functions), `programHeader.test.tsx` (four modes incl. trainee note), `exerciseMenu.test.tsx`. API: extend `apps/api/tests/copy.test.ts` for "(copy)" naming, truncation at 100 characters and coached copies keeping the name. Shared: unit test for `copyName`. Contrast: a unit test computing WCAG contrast for each text/background token pair used (SC-002).
- **Rationale**: Existing acceptance tests stay as the regression net (SC-006).
