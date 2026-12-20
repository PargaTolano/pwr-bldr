---
description: "Task list for 006 Restyle All Screens to the Design System"
---

# Tasks: Restyle All Screens to the Design System

**Input**: Design documents from `/specs/006-restyle-design-system/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui.md, quickstart.md

**Tests**: Requested. FR-012 and SC-001/SC-002 require every frame to be measured against the
running app, so the visual check is built first and must fail before the restyle. Existing
behaviour tests in `apps/web/tests/` are updated, never deleted (quickstart).

**Sources of truth**: `pwr-bldr-ux.figcraft` (project root) and the constitution's Design System.
Where a task gives a measurement, it was read from the design file; if the file disagrees, the
file wins. Frame names below are exactly as in the file.

**Fidelity rule for every UI task**: sizes and positions within 1 px of the frame, colours and
type styles exact, only the differences in `contracts/ui.md#accepted-differences`. Every shared
component and layout region gets `data-slot="<component-name>"` (contracts/ui.md, Markers).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1–US5 from spec.md

---

## Phase 1: Setup

**Purpose**: Tooling for the visual check (research R2, R3).

- [X] T001 Add `playwright-core` as a devDependency of `apps/web` in `apps/web/package.json` and update `pnpm-lock.yaml`
- [X] T002 [P] Export every frame listed in spec.md "Design Reference" (16 frames on page "Programs", plus each component set on page "00 · Design System") as PNG at scale 1 with the figcraft MCP `screenshot`/`export` tools into `specs/006-restyle-design-system/frames/<frame-name>.png`
- [X] T003 [P] Extract the measurement targets of each frame (for every `data-slot` region: x, y, width, height relative to its frame, padding, gap, radius, border colour/width, fill, and for text: font family, size, line height, weight, colour) from the design file via figcraft `get_node` into `apps/web/tests/visual/targets.json`, keyed by frame name then slot name
- [X] T004 Create `docker/docker-compose.visual.yml`: a `visual` service on the official Playwright image (version matching `playwright-core`) that waits for `web`, runs `node apps/web/tests/visual/run.mjs`, mounts the repo, and publishes no ports; the stack is run with project name `pwr-bldr-visual` so it gets its own `db` volume (research R3, R-01)

---

## Phase 2: Foundational (Visual check — blocks all stories)

**Purpose**: The definition of done. It must run end to end and FAIL on today's app.

- [X] T005 Write `apps/web/tests/visual/seed.mjs`: through the API (`/api/auth/register`, `/api/programs`, `PUT /api/programs/:id/content`, `/api/programs/:id/shares`) create `coach@example.com` and `trainee@example.com` and the data drawn in the frames: program "UL UFB" (metric, numbered days) with Week 1 → Day 1 → blocks "Upper Strength" (Wide-Grip Barbell Bench Press 3 sets 7 × 100.06 kg RPE 7 with statuses Completed, Completed, Attempted and the drawn notes; Chest Supported Smith Machine Row; Sagittal Keenan Flaps (Wrist Cuffed); Frontal Hammer Strength Pulldown) and "Limb Accessories" (3 exercises · 6 sets), Week 2, the seven drawn 1RM values, columns Reps/Weight/%1RM/RPE with Log actual on Reps, Weight, RPE; a coached copy for the trainee, a view-and-copy share, and "FB X3" owned plus coached so the list shows 3 rows. Use the closest exercise names in the seeded catalogue when an exact one is missing and note them in the script
- [X] T006 Write `apps/web/tests/visual/capture.mjs`: for each frame in `targets.json`, open the matching screen and state (list; editor with status menu on set 2 and column menu open; trainee view; view-and-copy; empty exercise; each dialog; New program with Units and Day labels open) at 1440×900 or 390×844, then save a full-page screenshot to `specs/006-restyle-design-system/frames/<frame-name>.app.png`
- [X] T007 Write `apps/web/tests/visual/measure.mjs`: for each frame, read boxes and computed styles of every `[data-slot]` element, compare with `targets.json` (1 px tolerance for geometry, exact for colour and type), skip differences listed in `apps/web/tests/visual/accepted.json` (the 7 items of contracts/ui.md), and write `specs/006-restyle-design-system/frames/report.md` with one section per frame; exit non-zero on any difference or missing slot
- [X] T008 Write `apps/web/tests/visual/run.mjs` that runs seed, capture and measure in order, and add a root script `"visual"` in `package.json` running the quickstart Compose command
- [X] T009 Run the visual check once on the current code and commit nothing; confirm it fails and that `frames/report.md` lists the gaps of research R1 (this is the baseline)

**Checkpoint**: The check runs inside Compose and reports the current gaps.

---

## Phase 3: User Story 1 - One consistent look everywhere (Priority: P1) 🎯 MVP

**Goal**: Every shared component matches its drawn version in every drawn state (FR-001, FR-002).

**Independent Test**: The "00 · Design System" sections of `frames/report.md` show no
differences.

### Foundations

- [X] T010 [US1] In `apps/web/src/index.css` check every token, type style, radius and the menu shadow against the constitution's Design System and fix any difference; add the breakpoint `--breakpoint-desk: 768px` used for the desktop layout (research R4); remove tokens no component uses
- [X] T011 [P] [US1] Replace drawn icons in `apps/web/src/components/Icon.tsx` so each is Lucide outline at 16 px with 1.5 px stroke (Chevron down/right, Plus, X, Check, Copy, Trash, Grip, More, Columns, Note, Minus, Circle, Search, Upload, Image); `Note` is the pencil used by Coach notes

### Components (each in its own file, `data-slot` named after the design component)

- [X] T012 [P] [US1] `apps/web/src/components/ui/button.tsx`: variants Primary, Secondary, Ghost (no fill, primary text and icon), Danger (danger-subtle fill, danger text) at 32 px high, 12 px side padding, 8 px gap, radius 8, Label style; remove unused sizes (`xs`, `lg`, `icon-xs`, `icon-lg`) and the legacy aliases after updating callers; keep the coarse-pointer 44 px hit area
- [X] T013 [P] [US1] Add an `IconButton` (28 px square, radius 4, muted 16 px icon, tones Default and Danger where Danger only changes hover) in `apps/web/src/components/ui/icon-button.tsx` and use it for every card delete, close, remove and "more" control
- [X] T014 [P] [US1] `apps/web/src/components/ui/badge.tsx`: Status pill 20 px high, padding 2/6, gap 4, radius full, Caption style, with icon: Completed (check, success on success-subtle), Pending (6 px muted dot on surface-raised), Missed (X, danger on danger-subtle), Attempted (minus, warning on warning-subtle); plus neutral tag (surface-raised, padding 2/8) and day-type pill (accent fill, text colour)
- [X] T015 [P] [US1] `apps/web/src/components/ui/cell-input.tsx`: 28 px high, padding 0/8, radius 4, Code style right-aligned; states Default (surface-sunken, border), Empty (muted "—"), Focus (2 px primary border), Error (danger-subtle fill, danger border and text), Read only (no fill, no border)
- [X] T016 [P] [US1] `apps/web/src/components/ui/input.tsx`, `native-select.tsx`, `textarea.tsx`, `label.tsx` and `Field.tsx`: Text field and Select field as drawn (label in Label style 8 px above; control 36 px, radius 8, padding 0/12 (select 0/10/0/12 with chevron), surface-sunken, border; focus 2 px primary; select open 1 px primary)
- [X] T017 [P] [US1] `apps/web/src/components/ui/search-field.tsx`: 40 px, radius 8, padding 0/12, gap 8, search icon muted (primary when focused), focus 2 px primary
- [X] T018 [P] [US1] `apps/web/src/components/ui/dropdown-menu.tsx`: menu surface-raised, border, radius 8, padding 4, gap 2, menu shadow; optional Caption heading (padding 4/8); items 32 px, padding 0/8, gap 8, radius 4, Body style, hover/highlight accent fill, check icon in primary on the selected item
- [X] T019 [P] [US1] `apps/web/src/components/ui/checkbox.tsx` and `toggle-switch.tsx`: Checkbox 16 px, radius 4 (checked: primary fill, on-primary check; unchecked: 1.5 px muted border); Toggle 28×16, radius full, padding 2, 12 px knob (on: primary track, onyx knob; off: surface-sunken track with border, muted knob)
- [X] T020 [P] [US1] Add a Chip (28 px, radius full, padding 0/12, Body small; selected: success-subtle fill, primary border and text with leading check, padding-left 8) in `apps/web/src/components/ui/chip.tsx`
- [X] T021 [P] [US1] `apps/web/src/components/ui/segmented.tsx` and `tabs.tsx`: Filter as drawn (container surface-sunken, border, radius 8, padding 4, gap 2; segments 28 px, padding 6/12, gap 6, radius 4; selected surface-raised; count in Caption, primary when selected)
- [X] T022 [P] [US1] `apps/web/src/components/ui/dialog.tsx`, `alert-dialog.tsx` and `apps/web/src/components/Modal.tsx`: width 560 (prop for 540), surface, border, radius 12, menu shadow; header padding 20/16/16/24 with Heading 3 title, optional Body small subtitle 4 px below, IconButton close; body padding 0/24/24/24; footer surface-sunken, padding 16/24, gap 8, right-aligned (Ghost Cancel then Primary), bottom radius 11; on 390 px fit the viewport with a scrolling body and a fixed footer
- [X] T023 [P] [US1] `apps/web/src/components/ui/card.tsx`, `collapsible-section.tsx` and `DragHandle.tsx`: chevron 16 px muted inside a 28 px target, grip 16 px muted; card variants for week (surface-sunken, border, radius 12), day and exercise (surface, border, radius 8), with `data-slot`
- [X] T024 [P] [US1] `apps/web/src/components/ui/table.tsx`: data table as in "Program list" (container surface, border, radius 12; header 40 px surface-sunken, Caption muted labels, padding 0/16 per cell inside 0/8 row padding; rows 60 px with 1 px top border, hover surface-raised)
- [X] T025 [P] [US1] `apps/web/src/components/ui/sonner.tsx`, `tooltip.tsx`: use only shared tokens (surface-raised, border, radius 8, menu shadow, Body style); no colours outside the Design System
- [X] T026 [US1] Update every caller of renamed or removed variants (grep `variant="outline"`, `variant="destructive"`, `variant="default"`, `size="xs"`, `size="lg"`, `size="icon`) across `apps/web/src/`, and update affected assertions in `apps/web/tests/*.test.tsx`
- [X] T027 [US1] Run `pnpm -r typecheck`, `pnpm -r test` and the visual check; the Design System sections of `frames/report.md` must be clean

**Checkpoint**: All shared parts match. MVP can be reviewed on any screen.

---

## Phase 4: User Story 2 - The program screen matches its frames (Priority: P2)

**Goal**: "Program editor", "Program Trainee View Mode", "Program View and Copy Mode", their
Mobile frames, "Status picker — states" and "Exercise — no exercise chosen" (FR-005, FR-008, FR-009).

**Independent Test**: Those sections of `frames/report.md` are clean, and the R6 functions in
research.md still work (quickstart manual table).

### Page and header

- [X] T028 [US2] `apps/web/src/routes/RequireAuth.tsx`: main column padding 32/132/64 at ≥768 px with content capped at 1176 px centred (32 px sides below 1440), 24/16/32 below 768 px; gaps 24 (desktop) and 16 (mobile) (research R4)
- [X] T029 [P] [US2] `apps/web/src/components/TopBar.tsx`: 56 px, surface-sunken, bottom border, padding 0/32 (16 on mobile), Brand = 20 px primary square radius 4 + "pwr-bldr" Body strong + "/" + section in muted Body, gap 8; Account = email Body small muted (hidden below 768 px) + Secondary "Log out", gap 16
- [X] T030 [US2] `apps/web/src/components/ProgramHeader.tsx`: eyebrow "Program" (Caption muted; "Program · Coached by {coach}" for trainees, accepted difference 4), name Heading 1 as a plain heading in every mode (while editing, rename through an inline editable heading that keeps the same box and type, accessible name "Program name"), unit row 8 px below; actions right-aligned and bottom-aligned with gap 8; editing: Day labels select-pill, Secondary "Discard", Primary "Save changes" with check; viewer-editor: Secondary "Share", Secondary "Copy to my programs", Primary "Edit"; view-copy: Secondary "Copy to my programs"; on mobile the title block stacks above actions, editing puts Day labels on its own row and Discard/Save each take half the width, view-copy's button is full width
- [X] T031 [P] [US2] `apps/web/src/components/UnitSelectors.tsx`: each selector is one 28 px pill (surface, border, radius 8, padding 0/8/0/12, gap 8) with the muted label and the value inside ("Weight kg ⌄", "Distance yd ⌄")

### 1RM panel

- [X] T032 [US2] Rebuild `apps/web/src/components/OneRepMaxPanel.tsx`: card surface, border, radius 12, padding 16 (12 mobile), gap 12; header row: "1RM" Heading 3 + hint Body small muted + Ghost "Add lift" at the end (editing only); pills in a 4-column grid with gap 8 (one column on mobile), each pill 36 px min, surface-sunken, radius 8, padding 8/12, name Body small, value Code primary; every program exercise is listed and a missing value shows "not set" (research R6); while editing the pill is a button named "Set 1RM for {exercise}" that opens the existing 1RM dialog, and on hover or focus it becomes the drawn Hover state (surface-raised, border, padding 8/8/8/12) with a 20 px IconButton "Remove 1RM for {exercise}"; on touch the remove action is inside the 1RM dialog instead; restyle the 1RM dialog with the shared dialog layout
- [X] T033 [US2] Update `apps/web/tests/addLift.test.tsx` and `apps/web/tests/calculations.test.tsx` for the pill structure and names

### Hierarchy cards

- [X] T034 [US2] `apps/web/src/components/WeekView.tsx`: each week is a card (surface-sunken, border, radius 12); header 64 px, padding 0/16 (12 mobile), gap 12: chevron, name Heading 2, summary Code muted, spacer, progress pill, Secondary "Duplicate week" (icon-only on mobile), IconButton delete (muted, not red); body: days in a column, gap 12, padding 0/16/16/16 (0/8/8/8 mobile); "Add week" Secondary below the weeks, 12 px gap
- [X] T035 [US2] `apps/web/src/components/DayCard.tsx`: day card (surface, border, radius 8); header 56 px, padding 0/12, gap 12: chevron, grip, name Heading 3, day-type pill, summary Code muted (hidden on mobile), spacer, progress pill, Ghost "Make rest day", Secondary "Duplicate day" (icon-only on mobile), IconButton delete; on mobile "Make rest day" moves into the day-type pill, which becomes a button (contracts/ui.md); blocks column gap 16 padding 4/16/16/16; footer with Ghost "Add day" 8 px below the day list; Secondary "Add block" (renamed from "Add new block", contracts/ui.md)
- [X] T036 [US2] `apps/web/src/components/BlockCard.tsx`: no card fill; header 48 px, padding 0/8, gap 8: chevron, grip, 3×18 primary accent bar radius 2, name Heading 3, rounding pill "Rounding: {value}" (surface-raised, Caption muted, clickable to change rounding), summary Code muted, spacer, Secondary "Columns", Secondary "Duplicate", Danger "Delete" (all icon-only on mobile); exercises column gap 8; footer gap 4 with Coach notes and Ghost "Add exercise"
- [X] T037 [US2] `apps/web/src/components/ExerciseCard.tsx`: card (surface, border, radius 8, clip); header 52 px, padding 0/8, gap 8: chevron, grip, title row gap 12 with name Body strong and summary Code muted on one line (summary hidden and name wrapping to 2 lines on mobile), progress pill, Ghost "Change" (desktop; on mobile moved into the "…" menu, research R6), IconButton "More"; empty state as "Exercise — no exercise chosen": Secondary "Choose exercise" + hint "Choose an exercise before adding sets" (Body small danger with 6 px danger dot), IconButton remove instead of More; footer padding 4/8 with Ghost "Add set"
- [X] T038 [P] [US2] `apps/web/src/components/RoundingSelect.tsx`: render as the rounding pill trigger (T036) opening the shared menu
- [X] T039 [US2] Update `apps/web/tests/collapse.test.tsx`, `structureEditing.test.tsx`, `duplication.test.tsx`, `exerciseMenu.test.tsx`, `rounding.test.tsx`, `mobile.test.tsx` for the new structure and names

### Set table

- [X] T040 [US2] `apps/web/src/components/SetTable.tsx`: header 32 px surface-sunken, padding 0/8, Caption muted labels ("Done" labels primary, right padding 16); rows 48 px, surface, padding 0/8; fixed column widths from research R5 (Set 56 with grip + Code number; Status 128; plan columns 64/88/72/64, Done columns 80/96/80; Notes fills; Actions 72); plan values Code muted right-aligned in view mode and cell inputs while editing (widths 48/72/56/48, Done inputs 64/80/64); %1RM shows only the value (Code), a missing 1RM shows "—" with an accessible description, a calculated value is muted with description "Calculated", and an overridden value shows a "Return to automatic" icon inside the cell only while focused (research R6); remove the stacked "1RM missing / Set 1RM / Auto" and "@" prefix; actions are IconButtons (duplicate, delete); the table scrolls horizontally inside its card when wider than it
- [X] T041 [P] [US2] `apps/web/src/components/SetStatusCell.tsx`: status pill with trailing chevron as the trigger (editable roles) opening the Status menu (heading "Set status", items Completed/Attempted/Pending with their icons, check on the selected one) as in "Status picker — states"; read-only shows the plain pill
- [X] T042 [P] [US2] `apps/web/src/components/FailureReasonRow.tsx`: padding 0/72/12/64, gap 4; label row "Failure reason" Caption warning + count Caption muted; textarea 56 px, surface-sunken, 1 px warning border, radius 4, padding 8/12, Body small; read-only shows the label and the text
- [X] T043 [P] [US2] `apps/web/src/components/SetNotesCell.tsx`: Notes cell padding 0/12, Body small muted "Add a note" placeholder; editing input as the drawn focused field (2 px primary, radius 4, full cell width); no visible count until focused; read-only shows the text or "—"
- [X] T044 [US2] Update `apps/web/tests/setStatus.test.tsx`, `setNotes.test.tsx`, `metrics.test.tsx`, `statusHighlight.test.tsx`, `blockTable.test.tsx`, `displayUnits.test.tsx`, `touchTargets.test.tsx`

### Notes and menus

- [X] T045 [US2] Coach notes in `apps/web/src/components/BlockCard.tsx` (or a new `apps/web/src/components/CoachNotes.tsx`): full width; editing as "Notes field" (label row with Note icon, Caption muted "Coach notes", count; textarea 72 px surface-sunken, border, radius 4, padding 8/12, Body small); read only as the drawn panel (surface-sunken, radius 8, 3 px primary left bar, "Coach notes" Caption muted + "Read only" at the end, note in Body); hidden when read only and empty
- [X] T046 [US2] `apps/web/src/components/BlockColumns.tsx`: Columns menu 300 px anchored under its button (align end), surface-raised, border, radius 8, padding 4, gap 2, shadow; header "Table columns" Body strong + hint Body small muted; column labels row ("Column", "Log actual", padding 4/8/4/52); one Column option per real column type (36 px: grip, Show checkbox, name Body, Log actual toggle; Dragging state with primary border and surface fill); rename by activating the name (no pencil); divider; footer Ghost "Add column"; on mobile also hosts "Rounding" (research R6)
- [X] T047 [US2] Update `apps/web/tests/tableColumns.test.tsx` and `sorting.test.tsx`
- [X] T048 [US2] `apps/web/src/routes/ProgramDetail.tsx`: compose header, 1RM panel and weeks with the drawn gaps; keep the R-13 notice (accepted difference 5) styled as a warning banner from shared tokens; trainee sees no Share/Edit (accepted difference 1)
- [X] T049 [US2] Run the visual check; the six program frames, "Status picker — states" and "Exercise — no exercise chosen" must be clean; then walk each row of research R6 by hand in the running app at 1440 and 390 px

**Checkpoint**: Program screen matches in all three roles at both widths.

---

## Phase 5: User Story 3 - The program list matches its frames (Priority: P3)

**Goal**: "Program list" and "Program list · Mobile" (FR-004).

**Independent Test**: Those two sections of `frames/report.md` are clean.

- [X] T050 [US3] `apps/web/src/routes/ProgramList.tsx` desktop: page header (Title Heading 1 + summary Body muted, gap 4; Primary "New program" bottom-aligned); toolbar 40 px (Filter, spacer, Search field 280 px); table columns Name 302, Trainee 280, Coach 280, Last update 200 ("Last update ↓"), Actions 96 (IconButtons duplicate and delete, gap 4, right padding 8); Name cell: name Body strong (primary for coached rows) + role tag; person cells: 24 px circle mark with initial + Body text; date Body + time Body small muted
- [X] T051 [US3] `apps/web/src/routes/ProgramList.tsx` mobile (<768 px): header keeps title and button on one row; toolbar stacks (Filter full width with four equal segments, Search full width), gap 12; table becomes stacked rows (padding 12/8/12/16, gap 8): Info column (name + tag, people lines, date + time, gap 8) and Actions (IconButtons, gap 4); no sideways scroll
- [X] T052 [US3] Update `apps/web/tests/programList.test.tsx` and `topBar.test.tsx`; run the visual check for the two list frames

**Checkpoint**: Entry screen matches.

---

## Phase 6: User Story 4 - Dialogs match their frames (Priority: P4)

**Goal**: "Dialog · Choose exercise", "Dialog · Exercise details", "Dialog · Create exercise",
"Dialog · New program" and its "Units open" and "Day labels open" states (FR-006).

**Independent Test**: The dialog sections of `frames/report.md` are clean; on 390 px each dialog
fits and its footer stays reachable.

- [X] T053 [P] [US4] `apps/web/src/components/ExercisePicker.tsx`: title "Choose exercise"; search row padding 0/24/12/24 with the Search field (autofocus); list padding 0/16/8/16, gap 4; Exercise option 44 px, radius 8, padding 0/8/0/12: name Body, equipment tag, spacer, "Details" Label muted (primary on hover, hover row surface-raised); footer: hint "Can't find it? Add your own." Body small muted + Secondary "Create exercise" with plus
- [X] T054 [P] [US4] `apps/web/src/components/ExerciseDetailDialog.tsx`: header padding 20/16/4/24; meta row of tags (padding 4/8, radius 4, Caption; equipment and mechanic neutral, primary muscles success-subtle/primary) with 16 px below; body gap 20: images grid (3 per row, 162×120, gap 12, surface-sunken, border, radius 8, placeholder Image icon when an image fails), "INSTRUCTIONS" Caption muted then numbered steps (20 px surface-raised circle with Caption number, Body text, gap 12); no Tip box and no separate Equipment section (research R8, accepted difference 2); update `apps/web/tests/exerciseDialog.test.tsx`
- [X] T055 [P] [US4] `apps/web/src/components/CreateExerciseDialog.tsx` and `apps/web/src/components/ImageChooser.tsx`: body gap 20; Name field; Instructions textarea 96 px with placeholder "One step per line"; "DETAILS" Caption muted then two-column rows (gap 12) of Equipment/Category, Level/Force, Mechanic; Primary muscles and Secondary muscles with "{n} selected" Caption primary and Chips (gap 8, wrapping); Images: dropzone (surface-sunken, dashed border, radius 8, padding 20/16, Upload icon, "Drop images here or browse" Body strong, hint Body small muted) and file rows (44 px, surface-raised, radius 8, Image icon, name Body small, size Caption muted, IconButton remove); footer Ghost "Cancel" + Primary "Create exercise" with plus; update `apps/web/tests/createExercise.test.tsx`
- [X] T056 [P] [US4] `apps/web/src/components/CreateProgramDialog.tsx`: width 540; title "New program" with subtitle "You can change everything later."; Name field full width; row of Units and Day labels selects (each half width, gap 12); open select menus as in the "Units open" and "Day labels open" frames (shared menu, check on the selected option); footer Ghost "Cancel" + Primary "Create program" with plus
- [X] T057 [US4] Run the visual check for the dialog frames and fix remaining differences

**Checkpoint**: All drawn dialogs match.

---

## Phase 7: User Story 5 - Screens without frames fit in (Priority: P5)

**Goal**: Undrawn surfaces built only from shared components and tokens (FR-007, FR-013).

**Independent Test**: Each surface checked on screen at 1440 and 390 px; a token audit finds no
colour or type style outside the Design System.

- [X] T058 [P] [US5] `apps/web/src/components/AuthForm.tsx`, `apps/web/src/routes/Login.tsx`, `apps/web/src/routes/Signup.tsx`: centred 400 px card (surface, border, radius 12, padding 24, gap 16) under the Top bar brand; Heading 2 title; Text fields; full-width Primary submit; Body small muted switch link in primary
- [X] T059 [P] [US5] `apps/web/src/components/ShareDialog.tsx`, `AddBlockDialog.tsx`, `AddDayDialog.tsx`, `ColumnDialog.tsx`, `ReauthDialog.tsx`, `ConfirmDialog.tsx`, `UnsavedChangesGuard.tsx`: shared dialog layout (T022) and fields only; confirmations use Danger for destructive confirm buttons
- [X] T060 [P] [US5] Empty, loading and error states in `apps/web/src/routes/ProgramList.tsx` and `apps/web/src/routes/ProgramDetail.tsx`, toasts in `apps/web/src/components/ui/sonner.tsx`, and the R-13 notice: shared tokens and type styles only
- [X] T061 [US5] Add `apps/web/tests/tokens.test.ts` that scans `apps/web/src/**/*.tsx` and fails on any hex/rgb colour literal, arbitrary colour class (`bg-[#…]`, `text-[#…]`) or font size outside the text-style utilities (SC-003)
- [X] T062 [US5] Extend `apps/web/tests/visual/capture.mjs` to also screenshot every undrawn surface at both widths into `frames/undrawn/`, and review them by eye against the shared components

**Checkpoint**: Nothing looks out of place.

---

## Phase 8: Polish & Cross-Cutting

- [ ] T063 Check widths 390, 600, 767, 768, 1024, 1440 and 1920 in `capture.mjs`: no overlap, no clipped controls, no page-level horizontal scroll (SC-005); fix in the affected components
- [ ] T064 [P] Keyboard and screen reader pass: every control reachable with Tab, visible 2 px focus, names per contracts/ui.md; extend `apps/web/tests/touchTargets.test.tsx` for new controls (IconButton, Chip, pills used as buttons)
- [ ] T065 [P] Update `apps/web/tests/contrast.test.ts` for new colour pairs; the two known shortfalls stay as accepted exceptions (constitution, Pending revisits)
- [ ] T066 Remove dead code left by the restyle (unused components, variants, CSS utilities) across `apps/web/src/`
- [ ] T067 Run `pnpm -r typecheck`, `pnpm -r test`, `pnpm --filter @pwr-bldr/web build` and the visual check; all must pass and `frames/report.md` must list no differences outside `accepted.json`
- [ ] T068 Rebuild the normal stack (`docker compose -f docker/docker-compose.yml up --build`) and walk quickstart.md "Manual" at 1440 and 390 px
- [ ] T069 Put the `frames/*.png` and `frames/*.app.png` pairs in `specs/006-restyle-design-system/frames/review.md` side by side and ask the design owner to accept each screen (SC-006); record accepted exceptions there

---

## Dependencies & Execution Order

- **Setup (T001–T004)** → **Visual check (T005–T009)** → all stories.
- **US1 (T010–T027)** blocks US2–US5: they reuse its components.
- **US2, US3, US4** are independent of each other after US1 (different files), except that
  US2's T028–T029 (page shell, top bar) are also used by US3; do them first if running in
  parallel.
- **US5** after US1; T059 benefits from T022.
- **Polish** after the stories in scope.

Within a story: component tasks, then test updates, then the visual-check task.

## Parallel Examples

- **US1**: T011–T025 touch different files and can run together after T010.
- **US2**: T031, T038, T041, T042, T043 in parallel; T034→T035→T036→T037 in sequence (shared
  nesting).
- **US4**: T053–T056 in parallel.
- **US5**: T058–T060 in parallel.

## Implementation Strategy

1. **MVP**: Phases 1–3. The visual check exists and every shared component matches; every screen
   already looks closer because they all use them.
2. Program screen (US2), the largest gap and the most used screen.
3. Program list (US3) and dialogs (US4).
4. Undrawn surfaces (US5), then polish and your review.

Stop at any checkpoint to review screenshots in `frames/`.
