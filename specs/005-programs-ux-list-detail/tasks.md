---

description: "Task list for the programs UX redesign (program list and program detail)"
---

# Tasks: Programs UX Redesign — Program List and Program Detail

**Input**: Design documents from `specs/005-programs-ux-list-detail/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md), [contracts/ui.md](./contracts/ui.md), [quickstart.md](./quickstart.md)

**Visual reference**: [programs-ux-list-detail.md](../../programs-ux-list-detail.md) — every color, size and spacing value in these tasks comes from it.

**Tests**: Included. The constitution requires testable rules to be covered by tests, and the plan lists the test files. Write each story's tests first and confirm they fail before implementing.

**Organization**: One phase per user story, in spec priority order (US1–US3 P1, US4 P2, US5 P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: The user story the task belongs to (US1–US5)

## Path Conventions

pnpm monorepo: web in `apps/web/src/` and `apps/web/tests/`, API in `apps/api/src/` and `apps/api/tests/`, shared code in `packages/shared/src/` and `packages/shared/tests/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependencies and the token layer every screen uses.

- [X] T001 Add `@fontsource-variable/inter` and `@fontsource-variable/jetbrains-mono` to `apps/web/package.json` dependencies and run `pnpm install` (research R3; bundled so nothing loads from outside Docker Compose, R-01)
- [X] T002 Import both fonts once at the top of `apps/web/src/main.tsx` (`import "@fontsource-variable/inter"; import "@fontsource-variable/jetbrains-mono";`)
- [X] T003 Rewrite `apps/web/src/index.css` with the design tokens (research R1, R2, data-model §3): on `:root` define `--background #06080A`, `--surface #0A2233`, `--surface-raised #0C3046`, `--surface-sunken #08151F`, `--text #F4F5F7`, `--text-muted #B4BBC4`, `--border-color #0F405E`, `--primary #0FBF9B`, `--primary-hover #6ED0B4`, `--on-primary #06080A`, `--focus #0FBF9B`, `--secondary #0F6A64`, `--accent #0F405E`, `--success #0FBF9B`, `--success-subtle #0FBF9B24`, `--warning #E0A23C`, `--warning-subtle #E0A23C29`, `--danger #E0505E`, `--danger-subtle #E0505E29`, `--info #41AAEF`; keep the shadcn names (`--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--muted`, `--muted-foreground`, `--primary-foreground`, `--secondary-foreground`, `--accent-foreground`, `--destructive`, `--input`, `--ring`, `--border`) as aliases of the new tokens; delete the light `:root` values, `--success-text`, `--info-text` and the old `#2ea043`/`#0969da` values; expose every token in `@theme inline` as `--color-*`; set `--font-sans: "Inter Variable", sans-serif` and `--font-mono: "JetBrains Mono Variable", monospace`; set `--radius-sm: 4px`, `--radius-md: 8px`, `--radius-lg: 12px`; add `--shadow-menu: 0 12px 28px -6px rgb(15 23 42 / 0.055)`
- [X] T004 Add the 11 text-style utilities to `apps/web/src/index.css` with `@utility` (research R4): `text-display` 32/40 600 −1%, `text-h1` 28/36 600 −1%, `text-h2` 22/28 600, `text-h3` 16/24 600, `text-body-lg` 16/24 400, `text-body` 14/20 400, `text-body-strong` 14/20 600, `text-body-sm` 12/16 400, `text-label` 13/16 500, `text-caption` 11/16 500 +4%, `text-code` 13/20 400 in the mono font with `font-variant-numeric: tabular-nums`; set `body` to `font-sans text-body bg-background text-text`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared primitives used by every story.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T005 [P] Create `apps/web/src/components/Icon.tsx`: re-export the Lucide icons used (ChevronDown, ChevronRight, Plus, X, Check, Copy, Trash2, GripVertical, MoreHorizontal, Columns2, StickyNote, Minus, Circle, Search, Upload, Image) wrapped so they default to `size={16}` and `strokeWidth={1.5}` with `aria-hidden` (FR-006, research R6)
- [X] T006 [P] Restyle `apps/web/src/components/ui/button.tsx`: variants `primary` (bg-primary, text-on-primary, hover bg-primary-hover), `secondary` (bg-surface-raised, 1 px border-border, text-text), `ghost` (transparent, text-text), `danger` (bg-danger-subtle, text-danger); sizes `md` (h-8, px-3, gap-2, rounded-md, text-label) and `icon` (size-7, rounded-sm); keep the old variant names `default`/`outline`/`destructive` mapped to primary/secondary/danger so existing callers compile; focus ring 2 px `focus`; on `@media (pointer: coarse)` extend the hit area to at least 44 × 44 px with a centered `::after` without changing the visual size (FR-005, FR-007, research R18)
- [X] T007 [P] Create `apps/web/src/components/ui/badge.tsx`: pill `h-5 rounded-full px-1.5 gap-1 text-caption`, `tone`: `success` (text-success, bg-success-subtle), `warning` (text-warning, bg-warning-subtle), `neutral` (text-text-muted, bg-surface-raised), `danger` (text-danger, bg-danger-subtle); optional leading icon and trailing ChevronDown (FR-029)
- [X] T008 [P] Create `apps/web/src/components/ui/dropdown-menu.tsx` from Radix `DropdownMenu` (shadcn pattern): content `bg-surface-raised border border-border rounded-md shadow-menu p-1 gap-0.5`, label, item with leading icon, `RadioItem` with trailing Check for the selected value (`menuitemradio` + `aria-checked`) (FR-004, research R7)
- [X] T009 [P] Create `apps/web/src/components/ui/cell-input.tsx`: `h-7 rounded-sm px-2 text-code text-right`; states default (bg-surface-sunken, border-border, text-text), empty placeholder "—" in text-text-muted, focus (border-focus), error (`aria-invalid="true"` → bg-danger-subtle, border-danger, text-danger), read-only (no fill, no border) (FR-026, contracts/ui.md)
- [X] T010 [P] Create `apps/web/src/components/ui/collapsible-section.tsx` on Radix Collapsible: controlled `open`/`onOpenChange`, trigger `button` named "Collapse {name}" / "Expand {name}" with `aria-expanded`, ChevronDown when open, ChevronRight when closed (FR-019, contracts/ui.md)
- [X] T011 [P] Create `apps/web/src/components/ui/segmented.tsx` (Radix Tabs styled as one segmented control; each item shows a label and a count), `apps/web/src/components/ui/search-field.tsx` (`role="searchbox"`, Search icon, Default/Focus states) and `apps/web/src/components/ui/toggle-switch.tsx` (Radix Switch, `role="switch"`) (FR-005, FR-012, FR-015)
- [X] T012 [P] Restyle `apps/web/src/components/ui/input.tsx`, `textarea.tsx`, `checkbox.tsx`, `native-select.tsx`, `tabs.tsx`, `table.tsx`, `tooltip.tsx`, `card.tsx` to the tokens: fills surface-sunken (inputs) or surface (cards), 1 px border-border, radius 4 (inputs) / 8 (cards), focus border focus, text styles from T004 (FR-001–FR-005)
- [X] T013 [P] Restyle `apps/web/src/components/ui/dialog.tsx`, `alert-dialog.tsx` and `apps/web/src/components/Modal.tsx` to the design dialog layout: bg-surface, header padding 20/16/16/24 with title `text-h3` and a close icon button, body padding 0/24/24/24 with gap 16, 1 px divider, footer h-16 bg-surface-sunken padding 16/24 with right-aligned actions gap 8, overlay over background (FR-023)
- [X] T014 [P] Write `apps/web/tests/contrast.test.ts`: compute WCAG contrast ratios for each text/background pair used (text and text-muted on background, surface, surface-raised, surface-sunken; on-primary on primary; success on success-subtle over surface; warning on warning-subtle over surface; danger on danger-subtle over surface) and assert ≥ 4.5:1 for text and ≥ 3:1 for border-border against surface (FR-007, SC-002)

**Checkpoint**: Tokens and primitives ready.

---

## Phase 3: User Story 1 - One consistent visual system (Priority: P1) 🎯 MVP

**Goal**: Every program screen uses the design's colors, text styles, spacing, corners, icons, buttons and top bar.

**Independent Test**: Open the program list and a program in each mode and compare with frames `Program list`, `Program editor`, `Program Trainee View Mode`, `Program View and Copy Mode` (quickstart #1).

### Tests for User Story 1

- [X] T015 [P] [US1] Write `apps/web/tests/topBar.test.tsx`: the top bar shows "pwr-bldr", "Programs", the signed-in email and a "Log out" button; logging out with unsaved changes still asks for confirmation (FR-009)

### Implementation for User Story 1

- [X] T016 [US1] Create `apps/web/src/components/TopBar.tsx`: h-14, bg-surface-sunken, 1 px bottom border-border, padding 0 32 (0 16 below `md`), space-between; left a 3 px Mint mark + "pwr-bldr" `text-body-strong`, "/" and section "Programs" in text-muted; right the email (`text-body-sm` text-muted) and a secondary "Log out" button
- [X] T017 [US1] Use `TopBar` in `apps/web/src/routes/RequireAuth.tsx` (keep the unsaved-changes logout confirmation) and set `main` to the page frame: padding 32/132/64/132 at `md`+ and 24/16/32/16 below, sections gap 24 (16 below `md`) (FR-010)
- [X] T018 [P] [US1] Restyle `apps/web/src/routes/Login.tsx`, `apps/web/src/routes/Signup.tsx` and `apps/web/src/components/AuthForm.tsx` to the tokens and text styles so no screen keeps the old palette (FR-001)
- [X] T019 [P] [US1] Replace every emoji or text-glyph icon in `apps/web/src/components/` and `apps/web/src/routes/` with `Icon.tsx` icons, and give every icon-only button an `aria-label` (FR-006)
- [X] T020 [US1] Grep `apps/web/src` for leftover `zinc`, `slate`, `gray`, raw hex colors, `bg-success/`, `text-success-text`, `text-info-text` and arbitrary `[..px]` spacing; replace with tokens and the 4 px scale (FR-001, FR-003)

**Checkpoint**: All screens use the new visual system; existing behavior untouched.

---

## Phase 4: User Story 2 - Set table and set status (Priority: P1)

**Goal**: Dense set table with fixed columns, input cells, status pill + "Set status" menu, per-set Notes and Failure reason box; no row tint.

**Independent Test**: Three sets: Completed, Attempted with a reason, Pending; check layout, pills, picker, Failure reason box and cell states in editing and viewing mode (quickstart #8, #9, #15).

### Tests for User Story 2

- [X] T021 [P] [US2] Rewrite `apps/web/tests/statusHighlight.test.tsx`: Completed pill has a Check icon and success tone, Attempted a Minus icon and warning tone, Pending a dot and neutral tone; no set row carries a status background class (FR-029, replaces 004 FR-013–FR-016)
- [X] T022 [P] [US2] Extend `apps/web/tests/setStatus.test.tsx`: a feedback-capable user opens `button` "Status: Pending, set 1", sees menu "Set status" with Completed/Attempted/Pending and `aria-checked` on the current one; choosing Attempted shows `textbox` "Failure reason, set 1" with "0/500"; a view-and-copy user sees no chevron and no menu (US2-5/6/8, FR-027, FR-028)
- [X] T023 [P] [US2] Extend `apps/web/tests/blockTable.test.tsx`: column headers in order Set, Status, each shown column then "Done" when Log actual is on, Notes, then the Actions column in editing mode only; planned values are text in viewing mode and inputs in editing mode; Done cells are inputs for feedback-capable users; editing rows offer "Duplicate set n" and "Delete set n" (US2-1/2/3, FR-024, FR-025)

### Implementation for User Story 2

- [X] T024 [US2] Rewrite `apps/web/src/components/SetStatusCell.tsx`: delete `STATUS_ROW_CLASS` and `STATUS_TEXT_CLASS`; render a `Badge` (Completed → success + Check, Attempted → warning + Minus, Pending → neutral + 6 px outlined dot); when the user may give feedback wrap it in a `DropdownMenu` trigger `button` "Status: {label}, set {n}" with ChevronDown, label "Set status", radio items Completed (Check), Attempted (Minus), Pending (Circle); otherwise render the badge without chevron (FR-027, FR-029, research R14)
- [X] T025 [US2] Update `apps/web/src/components/SetTable.tsx` layout: remove every status row tint; header row h-8 bg-surface-sunken px-2 with `text-caption` labels; body rows bg-surface px-2, cells h-12 px-2; fixed widths Set 56, Status 128, Reps/RPE/Time/Power 64, their Done 80, Weight/Distance 88, their Done 96, %1RM 72, Notes 364 (px-3), Actions 72; numbers `text-code` right-aligned; planned values as text-muted text in viewing mode and `CellInput` in editing mode; Done cells as `CellInput` for feedback-capable users, read-only state otherwise; Set cell shows the drag handle (editing only) and the number; Actions holds icon buttons "Duplicate set {n}" (default) and "Delete set {n}" (danger), gap 4, editing mode only (FR-024–FR-026, research R17)
- [X] T026 [US2] Update `apps/web/src/components/SetNotesCell.tsx`: placeholder "Add a note" in `text-body-sm` text-muted; inline edit input h-7 bg-surface-sunken 1 px border-focus radius 4; keep the 500-character limit and save behavior from 004
- [X] T027 [US2] Add the Failure reason box under Attempted rows in `apps/web/src/components/SetTable.tsx`: padding 0/72/12/64, gap 4; label row "Failure reason" (`text-caption`, text-warning) and counter "{len}/500" (`text-caption`, text-muted); textarea h-14 bg-surface-sunken 1 px border-warning radius 4 padding 8/12, placeholder "Why wasn't the set completed?"; still optional (FR-028, 004 FR-023)
- [X] T028 [US2] Wrap each set table in a horizontally scrolling `region` "Sets for {exercise}" with `min-width` equal to the sum of its visible column widths in `apps/web/src/components/SetTable.tsx` (FR-030)

**Checkpoint**: Set table matches frame `Set row`; status logging works in every mode.

---

## Phase 5: User Story 3 - Program detail layout by mode (Priority: P1)

**Goal**: Mode-specific header (incl. trainee "Coached by" note), 1RM panel, collapsible week/day/block/exercise sections with summaries and progress pills, exercise More menu, rounding pill, Columns menu and Coach notes.

**Independent Test**: Open one program as owner editing, owner viewing, trainee, and view-and-copy; collapse each level; switch a day to rest and back (quickstart #7, #10–#14).

### Tests for User Story 3

- [X] T029 [P] [US3] Write `apps/web/tests/programHeader.test.tsx`: editing → day-labeling select, "Discard", "Save changes"; OWNER viewing → "Share", "Copy to my programs", "Edit"; FULL viewing → "Copy to my programs", "Edit"; TRAINEE → no action buttons and text "Coached by {coach email}"; VIEW_COPY → "Copy to my programs" only; Weight and Distance unit selects present in all modes (US3-1/2/3/3a/4, FR-016)
- [X] T030 [P] [US3] Write `apps/web/tests/progress.test.ts` for `programSummary.ts`: `progress` counts COMPLETED sets over all training-day sets; style is completed only when `total > 0 && done === total`; rest days excluded; summaries "1 training day · 13 sets", "2 blocks · 7 exercises · 13 sets", "4 exercises · 7 sets", exercise summary from the first set with hidden/empty parts omitted (FR-019a, data-model §5)
- [X] T031 [P] [US3] Write `apps/web/tests/collapse.test.tsx`: each week/day/block/exercise trigger toggles `aria-expanded` and hides its content; collapsing never marks the draft dirty or adds history; edits inside a collapsed section survive; a newly added section starts expanded; a remount starts expanded (US3-12, FR-019, SC-005)
- [X] T032 [P] [US3] Write `apps/web/tests/exerciseMenu.test.tsx`: in editing mode `button` "More actions for {exercise}" opens a menu with exactly "Exercise details" and "Remove exercise"; details opens the existing dialog; remove removes the exercise from the draft; in viewing mode there is no More button; the empty exercise header keeps its Remove icon button (US3-9, FR-018a)
- [X] T033 [P] [US3] Update `apps/web/tests/rounding.test.tsx`: the block header shows `button` "Rounding: none", choosing 2.5 shows "Rounding: 2.5 kg"; no "Rounded to" text remains; the per-weight marker still shows the stored value; blocks without a weight column have no rounding pill (FR-020)
- [X] T034 [P] [US3] Extend `apps/web/tests/structureEditing.test.tsx`: "Make rest day" on a day with blocks asks for confirmation, then shows "Rest day" with no blocks and no progress pill; Discard restores the blocks; Save records one history entry; "Make training day" turns a rest day into an empty training day; weekday kept (US3-14, FR-019b)

### Implementation for User Story 3

- [X] T035 [P] [US3] Create `apps/web/src/lib/programSummary.ts` with `progress(sets)`, `progressTone(p)`, `weekSummary(week)`, `daySummary(day)`, `blockSummary(block)` and `exerciseSummary(exercise, block, display)` exactly as defined in data-model §5 (singular/plural forms; weight in the viewer's unit and rounding via existing `apps/web/src/lib/weightDisplay.ts`)
- [X] T036 [P] [US3] Create `apps/web/src/lib/useCollapsed.ts`: `useCollapsed()` returns `{ isOpen(id), toggle(id) }` backed by a `Set<string>` of collapsed ids in React state; nothing written to the draft, server or local storage (FR-019, data-model §4)
- [X] T037 [US3] Extract `apps/web/src/components/ProgramHeader.tsx` from `apps/web/src/routes/ProgramDetail.tsx`: eyebrow "Program" (`text-caption`, text-muted), name `text-h1`, Units row with Weight and Distance selects (existing `UnitSelectors`) in every mode; actions by mode per contracts/ui.md "Header actions by mode" — editing: day-labeling select, "Discard" (secondary), "Save changes" (primary, Check icon); OWNER viewing: "Share", "Copy to my programs" (secondary), "Edit" (primary); FULL viewing: "Copy to my programs", "Edit"; TRAINEE: no actions and caption "Coached by {access.coach}"; VIEW_COPY: "Copy to my programs" (FR-016, research R13)
- [X] T038 [US3] Restyle `apps/web/src/components/OneRepMaxPanel.tsx`: title "1RM" `text-h3`, hint "Used to work out %1RM in every set" text-muted, each lift as name + value with unit (`text-code`), ghost "Add lift" with Plus icon in editing mode only (FR-017)
- [X] T039 [US3] Rewrite the week header in `apps/web/src/components/WeekView.tsx` inside a `CollapsibleSection` keyed by week id: chevron, name `text-h3`, summary text-muted, spacer, progress `Badge` "{done}/{total} sets", and in editing mode "Duplicate week" (secondary, Copy icon) and Remove (danger icon button); "Add week" (secondary) below weeks (US3-6, FR-018, FR-019, FR-019a)
- [X] T040 [US3] Rewrite the day header in `apps/web/src/components/DayCard.tsx` inside a `CollapsibleSection`: chevron, drag handle (editing), name, "Training day"/"Rest day" pill, summary, spacer, progress `Badge` (training days only), and in editing mode the existing "Make rest day"/"Make training day" ghost button with its confirmation, "Duplicate day" (secondary), Remove (danger icon); ghost "Add day" below days (US3-7, US3-14, FR-019b)
- [X] T041 [US3] Rewrite the block header in `apps/web/src/components/BlockCard.tsx` inside a `CollapsibleSection`: h-12 px-2 gap-2; drag handle (editing), 3×18 px Mint accent bar radius 2, name `text-h3`, rounding pill (T042) when the block has a weight column, summary `text-label` text-muted, spacer, and in editing mode "Columns" (secondary, Columns2 icon), "Duplicate" (secondary, Copy icon), "Delete" (danger, Trash2 icon); ghost "Add exercise" in the block footer; secondary "Add block" below blocks (US3-8, FR-018)
- [X] T042 [US3] Rewrite `apps/web/src/components/RoundingSelect.tsx` as the rounding pill: `Badge` neutral trigger `button` "Rounding: none" or "Rounding: {step} {unit}" opening a `DropdownMenu` of None, 1, 1.5, 2, 2.5, 5; delete the "Rounded to …" label; keep 004 local-storage behavior and the per-weight marker in `SetTable` (FR-020, research R16)
- [X] T043 [US3] Rewrite the exercise header in `apps/web/src/components/ExerciseCard.tsx` inside a `CollapsibleSection`: chevron, drag handle (editing), title (name `text-body-strong` + summary `text-body-sm` text-muted), progress `Badge` "{done}/{total} done", and in editing mode ghost "Change" and `button` "More actions for {exercise}" opening a `DropdownMenu` with "Exercise details" (opens `ExerciseDetailDialog`) and "Remove exercise" (dispatches the existing `removeExercise` action); the empty-exercise variant shows no status, no Change, no More, and a danger icon "Remove {exercise}"; ghost "Add set" footer (US3-9, FR-018a, research R15)
- [X] T044 [US3] Restyle Coach notes in `apps/web/src/components/BlockCard.tsx`: 480 px wide; editing — StickyNote icon, label "Coach notes" (`text-label`), counter "{len}/1000", textarea placeholder "Cues, intent or reminders for this block"; other modes — read-only text with meta "Read only" (FR-021)
- [X] T045 [US3] Rewrite `apps/web/src/components/BlockColumns.tsx` as the "Table columns" `DropdownMenu`-style popover (300 px, shadow-menu): title "Table columns", hint "Drag to reorder. Log actual adds a Done column.", labels row "Column" / "Log actual", one row per existing column type with drag handle, `checkbox` "Show {column}", label and `switch` "Log actual {column}"; list only column types from 001–004 (no Tempo, no Rest); keep existing draft actions (FR-022, 003 FR-008a)
- [X] T046 [US3] Wire `apps/web/src/routes/ProgramDetail.tsx`: render `ProgramHeader`, `OneRepMaxPanel`, weeks; create one `useCollapsed()` and pass `isOpen`/`toggle` down to week, day, block and exercise sections; compute summaries/progress from the draft in editing mode and from the saved program otherwise; keep "No weeks yet." empty state (FR-016–FR-019a)
- [X] T047 [P] [US3] Restyle the dialogs to the design layout from T013: `apps/web/src/components/ExercisePicker.tsx` (title "Choose exercise", focused search "Search exercises", option rows with name, tag and "Details", footer hint "Can't find it? Add your own." + secondary button), `ExerciseDetailDialog.tsx` (title, meta tags, Images, Instructions, Tip), `CreateExerciseDialog.tsx` (Basics, Attributes, Primary/Secondary muscles as chips with Check when selected, Images with Upload; footer ghost + primary), `AddBlockDialog.tsx`, `AddDayDialog.tsx`, `ColumnDialog.tsx`, `ShareDialog.tsx`, `ConfirmDialog.tsx`; no behavior change (FR-023)

**Checkpoint**: Program detail matches the editor, trainee-view and view-and-copy frames in each mode.

---

## Phase 6: User Story 4 - Program list (Priority: P2)

**Goal**: List header summary, segmented filters with counts, name search, role pills, Trainee/Coach avatars, date/time, row Duplicate and Delete; copies named "<name> (copy)".

**Independent Test**: As coach and as Ana, check counts, search, Duplicate visibility, copy naming and row layout (quickstart #1–#6).

### Tests for User Story 4

- [X] T048 [P] [US4] Write `packages/shared/tests/copyName.test.ts`: `copyName("UL UFB") === "UL UFB (copy)"`; `copyName("UL UFB (copy)") === "UL UFB (copy) (copy)"`; for a 100-character name the result has length ≤ 100, ends with " (copy)" and has no space before " (copy)"; result always passes `programName` (data-model §1)
- [X] T049 [P] [US4] Extend `apps/api/tests/copy.test.ts`: `POST /programs/:id/copy` names the copy "<name> (copy)" for OWNER, FULL and VIEW_COPY callers; a 100-character name is shortened to fit; TRAINEE gets 403 and nothing is created; a trainee share's coached copy keeps the source name exactly (contracts/api.md, FR-015a, FR-015b, R-04, R-07)
- [X] T050 [P] [US4] Update `apps/web/tests/programList.test.tsx`: heading "Programs" and summary "3 programs · 1 you coach"; tabs "All 3", "Owned 2", "Shared 0", "Coached 1"; typing "ufb" in `searchbox` "Search programs" narrows within the selected filter, case ignored, counts unchanged; "No programs match ‘zzz’."; rows sorted newest first; role pill texts; `button` "Duplicate {name}" present for OWNED, COACHED, SHARED+FULL, SHARED+VIEW_COPY and absent for SHARED+TRAINEE; Duplicate calls the copy endpoint and the new program appears first (US4-1–9, FR-011–FR-015a)

### Implementation for User Story 4

- [X] T051 [US4] Add `copyName(name: string): string` to `packages/shared/src/schemas/program.ts` and export it from the package index: returns `name + " (copy)"`; when longer than the `programName` max of 100 characters, cut `name` to `100 - 7` characters and remove trailing spaces before appending (research R11, data-model §1)
- [X] T052 [US4] In `apps/api/src/modules/programs/service.ts` give `copyProgram(tx, sourceId, newOwnerId, options?: { name?: string })` an optional name (default `source.name`) and make `copyToMyPrograms` pass `{ name: copyName(source name) }`; leave the call in `apps/api/src/modules/shares/service.ts` unchanged so coached copies keep the source name (FR-015a, FR-015b)
- [X] T053 [P] [US4] Create `apps/web/src/lib/programListView.ts`: `filterCounts(items)` (All = total, Owned/Shared/Coached by `relation`), `listSummary(items)` → "{n} program(s)" + " · {m} you coach" only when m > 0, `searchPrograms(items, term)` (trimmed, case-insensitive `includes` on name), `canDuplicate(item)` = `relation === "OWNED" || relation === "COACHED" || (relation === "SHARED" && level !== "TRAINEE")` (data-model §5, research R10, R12)
- [X] T054 [US4] Rewrite `apps/web/src/routes/ProgramList.tsx`: page header (`text-h1` "Programs", summary text-muted, primary "New program" with Plus); toolbar with `Segmented` filters "All/Owned/Shared/Coached" + counts (existing per-filter empty messages kept), spacer, `SearchField` "Search programs" with the no-match message; table header Name, Trainee, Coach, "Last update ↓", Actions; rows bg-surface with hover state, sorted by `updatedAt` desc; Name = link + role pill ("Owner", "Coaching", or the share level "Full"/"Trainee"/"View and copy"); Trainee/Coach = initial avatar + email, "You", or "—"; Last update = date with time below; Actions = icon buttons "Duplicate {name}" (when `canDuplicate`, calls `useCopyProgram()` from `apps/web/src/api/shares.ts`, invalidates the list, toast on failure with `friendlyMessage(error, "duplicate the program")`) and "Delete {name}" (existing rules and confirmation) (FR-011–FR-015a)
- [X] T055 [US4] Restyle `apps/web/src/components/CreateProgramDialog.tsx` as "New program": Name text field, a row with Units and Day labels selects (menus 240 px, surface-raised), footer ghost "Cancel" + primary "Create program"; behavior unchanged (FR-011, FR-023)

**Checkpoint**: Program list matches frame `Program list`; copies are named consistently.

---

## Phase 7: User Story 5 - Mobile layout (Priority: P3)

**Goal**: 390 px layouts with tight margins, icon-only header buttons, hidden summaries and sideways-scrolling set tables; 44 px touch targets.

**Independent Test**: At 390 px, compare each screen with its `· Mobile` frame (quickstart #16, #17).

### Tests for User Story 5

- [X] T056 [P] [US5] Write `apps/web/tests/mobile.test.tsx`: header action buttons keep their accessible names when their labels are visually hidden (`sr-only`) below `md`; summaries, the block rounding pill and the day progress pill carry the below-`md` hidden class; each set table sits in `region` "Sets for {exercise}" with horizontal overflow (FR-030, FR-031)

### Implementation for User Story 5

- [X] T057 [US5] Apply the below-`md` rules in `apps/web/src/components/WeekView.tsx`, `DayCard.tsx`, `BlockCard.tsx`, `ExerciseCard.tsx` and `ProgramHeader.tsx`: wrap button labels in `max-md:sr-only` so only icons show, add `max-md:hidden` to summaries, the block rounding pill and the day progress pill (FR-031)
- [X] T058 [US5] Apply the mobile list layout in `apps/web/src/routes/ProgramList.tsx`: toolbar wraps (filters then full-width search), table scrolls sideways inside its container, top bar email hidden below `sm` as today (US5-1)
- [X] T059 [US5] Verify the coarse-pointer 44 × 44 px hit area from T006 also applies to `Badge` triggers, `CollapsibleSection` triggers, `CellInput`, checkbox, switch and menu items; extend each primitive in `apps/web/src/components/ui/` where missing (FR-007, SC-002)

**Checkpoint**: All screens match their mobile frames.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T060 [P] Update tests that assert superseded copy or labels across `apps/web/tests/` (e.g. "Save" → "Save changes", "Coach Notes" → "Coach notes", "Rounded to", status colors) without weakening their behavior checks (SC-006)
- [X] T061 Run `pnpm --filter @pwr-bldr/shared test`, `pnpm --filter @pwr-bldr/api test`, `pnpm --filter @pwr-bldr/web test` and `pnpm typecheck` from the repository root; fix every failure (SC-006)
- [ ] T062 Walk through every scenario in `specs/005-programs-ux-list-detail/quickstart.md` in the running Compose stack, including the Network-tab check that no font or icon is fetched from outside the app (R-01, SC-001)
- [X] T063 [P] Update the "Changes to 001–004" notes in `specs/004-metrics-status-notes-rounding/spec.md` with a one-line pointer to 005 for FR-013–FR-016 and FR-030a, so the superseded requirements are marked

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)** → **Foundational (Phase 2)** → user stories.
- **US1 (Phase 3)**: after Phase 2. Restyles the shell every other story renders in.
- **US2 (Phase 4)**: after Phase 2; independent of US1 functionally (uses primitives only).
- **US3 (Phase 5)**: after Phase 2; T046 integrates the set table, so finish US2's T025 before T046 to avoid conflicts in `SetTable.tsx`/`ExerciseCard.tsx`.
- **US4 (Phase 6)**: after Phase 2; independent of US2/US3. T052 depends on T051.
- **US5 (Phase 7)**: after US3 and US4 (it adjusts their headers and list).
- **Polish (Phase 8)**: after all stories.

### Within each story

- Tests first, confirmed failing.
- Pure helpers (`programSummary.ts`, `useCollapsed.ts`, `programListView.ts`, `copyName`) before the components that use them.
- `ProgramDetail.tsx` wiring (T046) after the section components (T039–T045).

### Parallel opportunities

- Phase 2: T005–T014 are all different files.
- US2: T021–T023 together; T026 alongside T024.
- US3: T029–T034 together; T035, T036 together; T038, T047 alongside the header rewrites.
- US4: T048–T050 together; T053 alongside T051/T052; API (T051, T052) and web (T053–T055) in parallel.
- US2, US3 and US4 can be staffed in parallel once Phase 2 is done.

## Parallel Example: User Story 3

```text
Task: "T029 programHeader.test.tsx"
Task: "T030 progress.test.ts"
Task: "T031 collapse.test.tsx"
Task: "T032 exerciseMenu.test.tsx"
Task: "T033 rounding.test.tsx"
Task: "T034 structureEditing.test.tsx"

Then:
Task: "T035 programSummary.ts"
Task: "T036 useCollapsed.ts"
```

## Parallel Example: User Story 4

```text
Task: "T048 copyName.test.ts"      Task: "T049 copy.test.ts"      Task: "T050 programList.test.tsx"
Task: "T051 copyName()" → "T052 copyToMyPrograms"      Task: "T053 programListView.ts" → "T054 ProgramList.tsx"
```

## Implementation Strategy

### MVP first (User Story 1)

1. Phase 1 and Phase 2.
2. Phase 3 (US1): the whole app restyled with the new tokens and top bar.
3. Stop and validate quickstart #1 and the contrast test; ship as a pure restyle.

### Incremental delivery

1. US1 → restyle shipped.
2. US2 → new set table and status picker (largest daily-use win).
3. US3 → program detail structure, collapsing, progress, modes.
4. US4 → list search, counts, Duplicate and copy naming.
5. US5 → mobile polish.
6. Phase 8 → regression and quickstart walk-through.

## Notes

- [P] = different files, no dependency on an incomplete task.
- Do not build the design's "Missed" status, Tempo or Rest columns (004 FR-005, FR-018; Zero Shadow Code).
- No migration and no new endpoint; the only API change is copy naming.
- Commit after each task or logical group.

## Phase 9: Convergence

- [X] T064 CRITICAL: expose on each coached program whether the trainee's account is logically deleted (`User.deletedAt`), in the program access data in `apps/api/src/modules/programs/service.ts` and `packages/shared/src/schemas/content.ts`, with an API test in `apps/api/tests/programs.test.ts` per Constitution R-13 (missing)
- [X] T065 CRITICAL: show a persistent notice bar at the top of the program screen to the coach when the trainee's account is logically deleted, in `apps/web/src/routes/ProgramDetail.tsx`, with a test in `apps/web/tests/` per Constitution R-13 (missing)
- [X] T066 [P] Add an "Add lift" control to the 1RM panel, shown only in editing mode, that opens the exercise picker and sets the chosen lift's 1RM, in `apps/web/src/components/OneRepMaxPanel.tsx` per FR-017 / US3 scenario 5 (missing)
- [X] T067 [P] Complete the "Table columns" menu in `apps/web/src/components/BlockColumns.tsx`: one "Show {column}" checkbox per existing column type, drag reordering through `SortableList`, and the hint "Drag to reorder. Log actual adds a Done column." per FR-022 (partial)
- [X] T068 Render the Failure reason box as a full-width row directly under each Attempted set row in `apps/web/src/components/SetTable.tsx` (padding 0/72/12/64, warning outline) instead of inside the status cell in `apps/web/src/components/SetStatusCell.tsx`, and update `apps/web/tests/setStatus.test.tsx` per FR-028 / US2 scenario 6 (partial)
- [X] T069 [P] Set Primary, Secondary, Ghost and Danger buttons to 32 px high by replacing the 21 `size="sm"` button usages in `apps/web/src/components` and `apps/web/src/routes` with the default size; icon buttons stay 28 px per FR-005 (partial)
- [X] T070 [P] Apply the 390 px page frame in `apps/web/src/routes/RequireAuth.tsx`: 24 px top margin and 16 px between sections below `md`, keeping 32 px top and 16 px gaps on wide screens per FR-010 / US5 scenario 1 (partial)
- [X] T071 [P] Make focus outlines 2 px on every control by replacing `focus-visible:ring-1` with `focus-visible:ring-2` in `apps/web/src/components/ui/*.tsx`, `CellInput`, `SetStatusCell.tsx`, `RoundingSelect.tsx` and `collapsible-section.tsx` per FR-003 (partial)
- [X] T072 [P] Show "You" in the list's Coach cell for COACHED rows and in the Trainee cell for SHARED rows at TRAINEE level, in `apps/web/src/routes/ProgramList.tsx` per FR-013 (partial)
- [X] T073 [P] Cut long program, block and exercise names to one line with an ellipsis and give the full name as a `title` attribute, in `apps/web/src/routes/ProgramList.tsx`, `apps/web/src/components/BlockCard.tsx`, `apps/web/src/components/ExerciseCard.tsx` and `apps/web/src/components/ProgramHeader.tsx` per the Edge Cases section (missing)
- [X] T074 [P] Route the Lucide icons used by `apps/web/src/components/ui/checkbox.tsx`, `dialog.tsx`, `native-select.tsx`, `dropdown-menu.tsx` and `sonner.tsx` through `apps/web/src/components/Icon.tsx` (16 px, 1.5 stroke) per FR-006 (partial)
