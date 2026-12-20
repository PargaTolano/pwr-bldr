# Feature Specification: Programs UX Redesign — Program List and Program Detail

**Feature Branch**: `ux/program-list|program-detail`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "@programs-ux-list-detail.md" — the design constraints taken from the `pwr-bldr-ux.figcraft` design file: the design system, the program list, the program detail in its three modes (owner editing, trainee viewing, view and copy), the set table, the status picker, the dialogs and the mobile layouts.

## Clarifications

### Session 2026-12-18

- Q: Status colors — follow the design (Mint / Amber pills, no row tint) or 004 (#2EA043 / #0969DA text and an 8% row tint)? → A: Follow the design. Completed is a Mint pill with a Check icon, Attempted an Amber pill with a Minus icon, Pending a neutral pill with a dot. Rows are not tinted. 004 FR-013 to FR-016 are replaced.
- Q: Are the behaviors that only the design defines (program-name search, per-filter counts, Duplicate on list rows, collapsible sections, progress pills, "Make rest day") in scope? → A: All of them are in scope.
- Q: Which program-list rows should offer the Duplicate action? → A: Every row the user may copy: owned, coached, and shared at Full or View and copy. Hidden on rows where the user is the trainee.
- Q: What should a copy made with Duplicate or "Copy to my programs" be named? → A: Both actions name the copy "<name> (copy)"; "Copy to my programs" no longer keeps the original name.
- Q: Which actions should the program header show to a trainee viewing their coached program? → A: No actions, plus a "Coached by <coach>" note in the header. The unit selectors stay. The design's "Program Trainee View Mode" frame is the owner's viewing mode.
- Q: What should the "More" menu on an exercise header contain? → A: In editing mode only: "Exercise details" and "Remove exercise". It is hidden in every other mode.

This feature restyles and reorganizes the program list and program detail screens to match the approved design. It builds on [001-program-builder-core](../001-program-builder-core/spec.md), [002-sets-sorting-custom-exercises](../002-sets-sorting-custom-exercises/spec.md), [003-sharing-duplication-completion](../003-sharing-duplication-completion/spec.md) and [004-metrics-status-notes-rounding](../004-metrics-status-notes-rounding/spec.md). Their requirements stay in force unless listed under "Changes to 001–004". The design constraints document, [programs-ux-list-detail.md](../../programs-ux-list-detail.md), is the visual reference for every requirement below; exact colors, sizes and spacing come from it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One consistent visual system (Priority: P1)

Every user who opens the program list or a program sees one coherent dark interface: the same background, surfaces, borders, text styles, spacing, corners, icons and buttons everywhere, matching the approved design.

**Why this priority**: Every other story depends on these shared colors, text styles and controls. It is visible to every user on every screen and can ship alone as a restyle.

**Independent Test**: Open the program list and a program in each mode. Compare each screen with the design frames `Program list`, `Program editor`, `Program Trainee View Mode` and `Program View and Copy Mode`, and confirm colors, text styles, spacing, corners, icons and button variants match.

**Acceptance Scenarios**:

1. **Given** any program screen, **When** it is shown, **Then** it uses only the design's named colors: Onyx background, Midnight surfaces, Deep Ocean borders, Mint primary, Teal secondary, Coral danger and Amber warning, plus the theme colors built on them.
2. **Given** any text, **When** it is shown, **Then** it uses one of the design's text styles: Display, Heading 1–3, Body large, Body, Body strong, Body small, Label, Caption or Code.
3. **Given** a number in a set table, **When** it is shown, **Then** it uses the monospaced Code style and is right-aligned.
4. **Given** any gap, corner or border, **When** it is shown, **Then** spacing is a multiple of 4 px, corners are 4, 8 or 12 px or fully round, and borders are 1 px (2 px for focus).
5. **Given** any action, **When** it is shown, **Then** it is a Primary, Secondary, Ghost or Danger button, or an icon button in the Default or Danger tone. Icons come from the design's outline set at 16 px, never emoji.
6. **Given** any screen, **When** it is shown, **Then** the top bar shows the product name, the current section ("Programs"), and the signed-in user's email with a sign-out action.

---

### User Story 2 - Set table and set status (Priority: P1)

A coach and a trainee read and log sets in one dense table. Columns have a fixed order. Planned values appear as plain numbers and logged values in small input cells. A colored status pill opens a status picker. Every set has a Notes cell, and an Attempted set has a Failure reason box under it.

**Why this priority**: The set table is where trainees spend their session and coaches review results; it is the core of the product.

**Independent Test**: In a program with three sets, mark one Completed, one Attempted with a failure reason, and leave one Pending. Confirm the table layout, pill colors, picker, Failure reason box and input-cell states in editing and viewing mode.

**Acceptance Scenarios**:

1. **Given** a set table, **When** it is shown, **Then** columns appear in this order: Set, Status, each shown block column followed by its "Done" column when performed values are logged, Notes, then Actions (editing mode only).
2. **Given** a set in viewing mode, **When** it is shown, **Then** planned values are read-only text, and Done values, status and set notes can be edited by users allowed to give feedback.
3. **Given** a set in editing mode, **When** it is shown, **Then** planned values are input cells and the row offers Duplicate and Delete icon actions.
4. **Given** an input cell that is empty, focused, invalid or read-only, **When** it is shown, **Then** it has the design's Empty ("—"), Focus (Mint border), Error (Coral border and fill) or Read-only look.
5. **Given** a set's status pill, **When** a user allowed to give feedback activates it, **Then** a "Set status" menu opens with Completed, Attempted and Pending, and a check next to the current status.
6. **Given** a set marked Attempted, **When** the table is shown, **Then** a "Failure reason" box with a 0/500 counter appears under that row, outlined in the warning color.
7. **Given** a status pill, **When** it is shown, **Then** Completed is Mint text on a 14% Mint fill with a Check icon, Attempted is Amber text on a 16% Amber fill with a Minus icon, and Pending is muted text on the raised surface with a small outlined dot. The row background is the same whatever the status.
8. **Given** a user who may only view, **When** they see a status pill, **Then** it shows no chevron and does not open the picker.

---

### User Story 3 - Program detail layout by mode (Priority: P1)

A program opens with a header (program name, display unit selectors and the actions for the user's mode), a 1RM panel, and then its weeks, days, blocks and exercises as collapsible sections. Each section has a header with its name, a short summary, a progress count where it applies, and the actions the user may take.

**Why this priority**: It frames every interaction with a program and makes the three permission modes visibly different, so users always know what they can change.

**Independent Test**: Open the same program as owner in editing mode, as owner in viewing mode, as trainee on a coached copy, and as a view-and-copy recipient. Confirm that header actions, visible controls and read-only areas match the design for each mode. Collapse and expand a week, a day, a block and an exercise. Turn a training day into a rest day and back.

**Acceptance Scenarios**:

1. **Given** the owner or a full-permission user in editing mode, **When** the program header is shown, **Then** it offers the day-labeling choice, Discard and Save changes.
2. **Given** a user with edit rights in viewing mode, **When** the program header is shown, **Then** it offers Share (owner only, as in 003), Copy to my programs and Edit.
3. **Given** a view-and-copy recipient, **When** the program header is shown, **Then** it offers Copy to my programs only.
3a. **Given** a trainee viewing their coached program, **When** the program header is shown, **Then** it offers no actions (no Share, Copy to my programs or Edit) and shows a "Coached by <coach email>" note.
4. **Given** any mode, **When** the program header is shown, **Then** the Weight and Distance display-unit selectors are shown and usable (004 FR-007, FR-008).
5. **Given** the 1RM panel, **When** it is shown, **Then** it lists each lift with its value and unit, and offers "Add lift" only in editing mode.
6. **Given** a week header, **When** it is shown, **Then** it shows the week name, a summary such as "1 training day · 13 sets", a progress pill such as "13/13 sets" and, in editing mode, Duplicate week and Remove.
7. **Given** a day header, **When** it is shown, **Then** it shows the day name, a "Training day" or "Rest day" tag, a summary such as "2 blocks · 7 exercises · 13 sets", a progress pill and, in editing mode, a drag handle, "Make rest day" (or "Make training day"), Duplicate day and Remove.
8. **Given** a block header, **When** it is shown, **Then** it shows a Mint accent bar, the block name, the viewing user's rounding as a pill ("Rounding: none" or "Rounding: 2.5 kg"), a summary such as "4 exercises · 7 sets" and, in editing mode, a drag handle, Columns, Duplicate and Delete.
9. **Given** an exercise header, **When** it is shown, **Then** it shows the exercise name, a summary of its sets such as "3 sets · 7 × 100.06 kg · RPE 7", a progress pill such as "3/3 done" and, in editing mode, a drag handle, Change and a More menu holding "Exercise details" and "Remove exercise". The More menu is hidden in every other mode.
10. **Given** a block's Coach notes, **When** they are shown in editing mode, **Then** they are a text box with a 0/1000 counter; **When** shown in any other mode, **Then** they are plain text marked "Read only".
11. **Given** viewing mode, **When** the program is shown, **Then** no drag handle, add, duplicate, remove, delete, Columns, Change, More or "Make rest day" control is shown.
12. **Given** a week, day, block or exercise header, **When** the user activates its chevron, **Then** its content collapses (chevron points right) or expands (chevron points down). Set tables are never collapsed into another form.
13. **Given** a progress pill, **When** it is shown, **Then** it counts the Completed sets out of all sets in that week, day or exercise. It uses the Completed style when every set is Completed and the Pending style otherwise, and it updates as soon as a set's status changes.
14. **Given** a training day in editing mode, **When** the user chooses "Make rest day", **Then** the day becomes a rest day; if it holds blocks, the user first confirms that they will be removed. **Given** a rest day in editing mode, **When** the user chooses "Make training day", **Then** it becomes an empty training day. Both changes are part of the editing draft.

---

### User Story 4 - Program list (Priority: P2)

A user lands on "Programs", sees how many programs they have, filters them by All, Owned, Shared or Coached with a count on each filter, searches by name, and scans a table that shows each program's role, trainee, coach and last update, with actions on each row.

**Why this priority**: The list is the entry point but already works; the redesign makes the right program faster to find.

**Independent Test**: With programs in each relation, confirm the header summary, the count on each filter, search by part of a name, Duplicate from a row, the role pill on each row, the Trainee and Coach cells, the update date and time, and the row actions.

**Acceptance Scenarios**:

1. **Given** the program list, **When** it is shown, **Then** the header reads "Programs" with a summary such as "3 programs · 1 you coach" and a primary "New program" action.
2. **Given** the filters All, Owned, Shared and Coached, **When** they are shown, **Then** they appear as one segmented control, each showing how many programs it lists, with All selected by default.
3. **Given** a program row, **When** it is shown, **Then** the name carries a role pill ("Owner", "Coaching", or the share level for shared programs); Trainee and Coach show an initial avatar with an email, "You", or "—"; and Last update shows the date with the time below it.
4. **Given** the list, **When** it is shown, **Then** programs are sorted by last update, newest first.
5. **Given** a row the user may delete, **When** it is shown, **Then** a Delete icon action is offered, with confirmation as today (003).
6. **Given** a row, **When** the pointer is over it, **Then** it shows the design's hover state.
7. **Given** text in "Search programs", **When** the user types, **Then** only programs in the selected filter whose name contains the text, ignoring case, are listed. The filter counts do not change.
8. **Given** a row the user may copy (owned, coached, or shared at Full or View and copy), **When** the user chooses its Duplicate icon action, **Then** a copy of that program is added to their own programs as "<name> (copy)", exactly as "Copy to my programs" does, and appears at the top of the list.
9. **Given** a row for a program where the user is the trainee, **When** it is shown, **Then** it offers no Duplicate action.

---

### User Story 5 - Mobile layout (Priority: P3)

A trainee logs a session on a phone. The same screens fit a 390 px-wide display: page margins are tighter, header buttons shrink to icons, summaries are hidden, and the set table stays a full table that scrolls sideways.

**Why this priority**: Logging often happens on a phone in the gym, but the desktop is where programs are written.

**Independent Test**: Open the program list and a program at 390 px wide in each mode. Confirm the margins, icon-only header buttons, hidden summaries, and a set table that scrolls sideways with every column.

**Acceptance Scenarios**:

1. **Given** a screen 390 px wide, **When** any program screen is shown, **Then** page margins are 16 px and sections are 16 px apart.
2. **Given** a narrow screen, **When** week, day and block headers are shown, **Then** Duplicate, Columns and Delete show only their icon, with an accessible name, and summaries are hidden.
3. **Given** a narrow screen, **When** a set table is shown, **Then** it keeps every column at its desktop width and scrolls sideways; it is never rearranged into cards.
4. **Given** a narrow screen, **When** any control is shown, **Then** its touch target is at least 44 × 44 px.

---

### Edge Cases

- A program with no weeks shows "No weeks yet." and, for editors in viewing mode, a prompt to choose Edit.
- An exercise slot with no exercise chosen shows the empty exercise header (no status, no Change) with only a Remove action, plus an empty set row and "Add set".
- A rest day shows the "Rest day" tag, no blocks, no progress pill and no "Add block".
- A week or exercise with no sets shows "0/0" in the Pending style.
- A filter with no programs shows its existing empty-state message (003). A search with no matches shows "No programs match ‘<term>’."
- Duplicating from the list a program the user cannot copy fails with a friendly message and adds nothing; every program in the list can be opened, so this happens only if access was removed meanwhile.
- Duplicating twice creates two copies, each named "<name> (copy)". Copying a copy gives "<name> (copy) (copy)".
- If "<name> (copy)" would exceed the program-name length limit, the original name is shortened so the suffix fits.
- Collapsing a section never discards unsaved edits inside it, and a newly added week, day, block or exercise always starts expanded.
- Undoing "Make rest day" with Discard restores the day's blocks; after Save, removed blocks remain in history (R-08).
- In weekday labeling, switching a day between rest and training keeps its weekday.
- Long program, block and exercise names are cut to one line with an ellipsis and show in full on hover or focus.
- A block that hides some columns shows only the shown ones, in the block's order. With every optional column hidden, Set, Status, Notes and Actions remain.
- Time, Distance and Power columns (004) look like the other numeric columns: Time and Power take the Reps width, Distance takes the Weight width.
- The "Missed" status pill in the design library is not used: only Pending, Completed and Attempted exist (004 FR-018).
- The design's Tempo and Rest column options are not added (004 FR-005); the Columns menu lists only existing column types.

## Requirements *(mandatory)*

### Functional Requirements

**Visual system**

- **FR-001**: The application MUST define the design's palette (Onyx #06080A, Midnight #0A2233, Deep Ocean #0F405E, Teal #0F6A64, Mint #0FBF9B, Coral #E0505E, Amber #E0A23C) and the theme colors built on it (Background, Surface, Surface raised, Surface sunken, Text, Text muted, Border, Primary, Primary hover, On primary, Focus, Secondary, Accent, Success, Success subtle, Warning, Warning subtle, Danger, Danger subtle, Info) with the values in the design constraints document. Screens MUST use only these named colors.
- **FR-002**: The application MUST provide the design's text styles (Display 32/40, Heading 1 28/36, Heading 2 22/28, Heading 3 16/24, Body large 16/24, Body 14/20, Body strong 14/20, Body small 12/16, Label 13/16, Caption 11/16, and Code 13/20 in a monospaced font) and use only these.
- **FR-003**: All spacing MUST be a multiple of 4 px. Corners MUST be 4, 8 or 12 px or fully round. Borders MUST be 1 px and focus outlines 2 px.
- **FR-004**: Floating menus (status picker, Columns menu, select menus) MUST use the raised surface, a 1 px border, 8 px corners and the design's large shadow. Nothing else casts a shadow.
- **FR-005**: The application MUST offer Primary, Secondary, Ghost and Danger buttons (32 px high, 8 px corners); Default and Danger icon buttons (28 × 28, 4 px corners); and the design's checkbox, toggle, text field, select field, search field, chip and menu item, each with the states shown in the design.
- **FR-006**: Icons MUST come from one outline icon set, at 16 px with a 1.5 px stroke. Emoji MUST NOT be used as icons.
- **FR-007**: The interface MUST meet WCAG AA contrast: 4.5:1 for text, 3:1 for large text and controls. On touch screens, every interactive control MUST have a touch target of at least 44 × 44 px.
- **FR-008**: Copy MUST be in English, short and verb-led, using the design's labels (for example "New program", "Save changes", "Duplicate day", "Add set", "Copy to my programs").

**Page frame**

- **FR-009**: Every program screen MUST show a top bar with the product name, the section name, and the signed-in user's email with a sign-out action.
- **FR-010**: On wide screens, page content MUST have 32 px top, 132 px side and 64 px bottom margins, with 24 px between sections. On screens 390 px wide, margins MUST be 24 px top, 16 px sides and 32 px bottom, with 16 px between sections.

**Program list**

- **FR-011**: The list header MUST show "Programs", a summary of how many programs the user has and how many they coach, and a primary "New program" action. That action opens the existing create dialog, restyled to the design.
- **FR-012**: The list MUST show the four existing filters (All, Owned, Shared, Coached) as a segmented control, each with the number of programs it lists.
- **FR-013**: The list table MUST show Name with a role pill, Trainee, Coach, Last update (date, with the time below) and row actions, sorted by last update with the newest first.
- **FR-014**: Activating a row MUST open the program, and rows MUST show a hover state. The Delete action MUST keep its existing rules and confirmation (003).
- **FR-015**: The list MUST offer a "Search programs" field that, as the user types, narrows the selected filter to programs whose name contains the text, ignoring case. Filter counts MUST NOT change with the search. The search text and selected filter are view state: they are not saved and reset on the next visit.
- **FR-015a**: Every row the user may copy (owned, coached, or shared at Full or View and copy) MUST offer a Duplicate icon action, and rows where the user is the trainee MUST NOT. The action copies the program into the user's own programs under the rules of "Copy to my programs" (003, R-07): the user owns the copy with full permissions, and nothing ever propagates between original and copy. The copy MUST be named "<name> (copy)".
- **FR-015b**: "Copy to my programs" on the program page MUST also name the copy "<name> (copy)", so both ways of copying give the same result.

**Program detail**

- **FR-016**: The program header MUST show the "Program" eyebrow, the program name, the Weight and Distance display-unit selectors in every mode, and the actions for the user's mode. Editing mode: day labeling, Discard and Save changes. Viewing mode with edit rights: Share (owner only), Copy to my programs and Edit. View and copy: Copy to my programs. Trainee on a coached program: no actions, and a "Coached by <coach email>" note. The design frame "Program Trainee View Mode" is the viewing mode of a user with edit rights.
- **FR-017**: The 1RM panel MUST show the title "1RM", the hint "Used to work out %1RM in every set", each lift's exercise name and value with its unit, and "Add lift" in editing mode only.
- **FR-018**: Week, day, block and exercise headers MUST show the names, summaries, tags and actions listed in User Story 3, scenarios 6–9. Editing actions MUST appear only in editing mode and only to users with edit permission (003 FR-022).
- **FR-018a**: In editing mode, the exercise header's More menu MUST hold "Exercise details", which opens the existing exercise details dialog, and "Remove exercise", which removes the exercise as the current Remove action does (part of the editing draft). The More menu MUST NOT be shown in any other mode. The empty exercise header keeps its separate Remove icon action.
- **FR-019**: Week, day, block and exercise headers MUST have a chevron that collapses and expands their content. Collapsed state is a view choice for the current visit: it MUST NOT modify the program, create a draft change or record history, and every section starts expanded on each visit.
- **FR-019a**: Week, day and exercise headers MUST show a progress pill counting Completed sets out of all sets beneath them ("13/13 sets", "3/3 done"). It MUST use the Completed style when every set is Completed and the Pending style otherwise, and MUST update as soon as a status changes. Rest days show no pill.
- **FR-019b**: In editing mode, the day header MUST offer "Make rest day" on a training day and "Make training day" on a rest day. Turning a day that holds blocks into a rest day MUST ask for confirmation and remove its blocks. The change is part of the editing draft: applied on Save and recorded in history (R-08), dropped on Discard. A day keeps its position and weekday.
- **FR-020**: The block header MUST show the viewing user's weight rounding as a pill that opens the rounding choice (004 FR-026). The pill replaces both the separate rounding selector and the "Rounded to …" label of 004 FR-030a. The marker on each rounded weight stays.
- **FR-021**: Block Coach notes MUST show a note icon, the label "Coach notes" and a 0/1000 counter in editing mode. In every other mode they MUST show as read-only text marked "Read only".
- **FR-022**: The Columns action MUST open a "Table columns" menu. In it, each existing column type can be shown or hidden, reordered by dragging, and marked "Log actual" (feedbackable, 003 FR-008a), which adds its "Done" column. Only column types from 001–004 are listed.
- **FR-023**: The choose exercise, exercise details, create exercise and new program dialogs MUST be restyled to the design's dialog layout (a header with a close action, the body, a divider, and a footer with right-aligned actions), without any change in behavior.

**Set table**

- **FR-024**: Set tables MUST show columns in this order: Set (drag handle and number), Status, each shown block column with its Done column right after it when logged, Notes, then Actions in editing mode only. Columns MUST have the fixed widths given in the design constraints document.
- **FR-025**: Planned values MUST be read-only text in viewing mode and input cells in editing mode. Done values, status, set notes and failure reason MUST be editable in any mode by users allowed to give feedback (003 FR-025, 004 FR-021), and read-only for view-and-copy users.
- **FR-026**: Input cells MUST have the design's Default, Empty, Focus, Error and Read-only states.
- **FR-027**: The status pill MUST open a "Set status" menu listing Completed, Attempted and Pending, with a check on the current status. It MUST show a chevron only when the user may change the status.
- **FR-028**: An Attempted set MUST show a "Failure reason" box under its row, with a 0/500 counter and an outline in the warning color. The reason stays optional (004 FR-023).
- **FR-029**: Status pills MUST look like this. Completed: Success text on Success subtle (Mint at 14%), with a Check icon. Attempted: Warning text on Warning subtle (Amber at 16%), with a Minus icon. Pending: Text muted on Surface raised, with an outlined dot. Set rows MUST NOT be tinted by status. Status text MUST meet 4.5:1 contrast against its pill.
- **FR-030**: On narrow screens, the set table MUST keep all its columns and scroll sideways.

**Mobile**

- **FR-031**: On screens 390 px wide, header summaries, the block rounding pill and any day progress pill MUST be hidden, and header buttons MUST show only their icon, with an accessible name.

### Changes to 001–004

- 004 FR-030a: the "Rounded to …" label next to the rounding selector becomes the block's rounding pill (FR-020). The marker on each rounded weight stays.
- 004 FR-019: the block notes label is written "Coach notes", in sentence case, as in the design.
- 003 FR-008a: the feedbackable flag is labeled "Log actual" in the Columns menu, and performed-value columns are labeled "Done".
- 003 FR-014 ("no other filter is added"): a program-name search is added next to the four filters, and each filter shows its count (FR-012, FR-015). No other filter is added.
- 003 Copy to my programs: also reachable from each list row as Duplicate (FR-015a), and the copy is now named "<name> (copy)" instead of keeping the original name (FR-015b). Coached copies made by a trainee share are not affected: they keep the original name.
- 001 FR-011: an existing day can be switched between training day and rest day in editing mode (FR-019b).
- 004 FR-013 to FR-016: replaced by FR-029. The success #2EA043 and info #0969DA colors, their text variants and the 8% row tint are removed; statuses use Mint, Amber and neutral pills.
- 004 SC-005 ("tell statuses apart from the row color alone"): statuses are told apart by the pill's color and icon instead.

### Key Entities *(include if feature involves data)*

- **Theme**: The design's palette, theme colors, text styles, spacing, corner, border and shadow values. The 004 success #2EA043 and info #0969DA colors are removed.
- **View state** (for the current visit only, never sent to the server): the list's selected filter and search text, and which sections are collapsed.
- **Day**: Its type (training or rest) can now change after creation (FR-019b).
- **Program**: A list Duplicate creates a new program owned by the user, as "Copy to my programs" does. No other program data changes; Week, Block, Exercise, Set and Column keep their definitions from 001–004.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a side-by-side review, 100% of the design frames (program list, program editor, trainee view and view-and-copy, each on desktop and mobile; the status picker; the dialogs) match the built screens in layout, color, type and copy, differing only in real data.
- **SC-002**: 100% of text and controls pass WCAG AA contrast, and 100% of interactive controls on a 390 px screen have touch targets of at least 44 × 44 px.
- **SC-003**: A trainee can set a set's status and fill its Done values in 3 actions or fewer per set, on desktop and on a 390 px screen.
- **SC-004**: In usability checks, users tell which mode they are in (editing, viewing with edit rights, trainee, or view and copy) within 5 seconds of opening a program, from the header actions alone.
- **SC-005**: Collapsing and expanding sections, changing filters and searching never add a history entry or an unsaved-changes prompt.
- **SC-007**: A user finds a known program among 50 by typing part of its name in under 5 seconds, and duplicates it from the list in 1 action.
- **SC-008**: Progress pills match the actual count of Completed sets in 100% of checked weeks, days and exercises, immediately after each status change.
- **SC-006**: Every existing behavior from 001–004 on these screens still works after the redesign, as checked by the existing acceptance scenarios.

## Assumptions

- **Dark only.** The design defines a single dark mode, and the application already runs dark-only, so no light theme is added.
- **Items in the design library with no matching requirement are not built.** The "Missed" status pill and the Tempo and Rest column options are excluded by 004 FR-018 and FR-005.
- **004 metrics are kept.** Time, Distance and Power columns do not appear in the design's sample data, but they are kept and styled like the other numeric columns.
- **The rounding pill is the selector.** The design shows rounding only as a pill on the block header, so the pill is assumed to open the existing rounding choice (None, 1, 1.5, 2, 2.5, 5).
- **Role pill for shared programs** shows the share level (Full, Trainee, View and copy), as the current list does, next to the design's "Owner" and "Coaching".
- **Desktop and 390 px are the two reference widths.** Between them, layouts adapt smoothly; no other widths are designed.
- **Collapsed state is not remembered** between visits; every section opens expanded.
- **List Duplicate reuses Copy to my programs**, so it follows the same permission (a trainee cannot copy their coached program) and the copy follows R-07.
- No behavior, permission or data rule from 001–004 or the constitution changes, except those listed under "Changes to 001–004".
