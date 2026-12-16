# Feature Specification: Program Builder Core (Auth, Program List, Program Detail)

**Feature Branch**: `001-program-builder-core`

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "User authentication (email + password, session-gated screens, ownership-scoped management); program list showing owned, coached and trainee programs with name, trainee, coach and last update; program detail with training days, blocks, typed columns (exercise, weight, percentage, RPE, RIR), exercise details from the free exercise database, weight bindings computed from 1RM, per-block notes, and block creation/deletion. Non-goals: hub publishing, sharing, coaching, or any user-to-user interaction."

## Clarifications

### Session 2026-12-15

- Q: Since coaching is out of scope for this iteration, what should the program list and permissions do about coached/trainee programs? → A: Only owned programs exist; Trainee and Coach columns are shown but always empty; coach permissions are defined but not exercised.
- Q: What does one row in a block's table represent? → A: One row = one exercise with a single Sets value; all its sets share the same reps, weight and RPE.
- Q: Can the same exercise appear on more than one row in a block? → A: No; an exercise appears at most once per block, and column names are also unique within the block.
- Q: How are changes saved in editing mode? → A: Batched: edits stay as an unsaved draft until the owner clicks Save (one history entry per save) or Discard; leaving with unsaved changes prompts a warning.
- Q: Are a program's days grouped into weeks or kept as one flat list? → A: Grouped into weeks: a program holds Week 1…N, each week holds its days, and days hold blocks.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Register, log in and reach a protected area (Priority: P1)

A new visitor creates an account with an email address and a password, then logs in. Once logged in, they can reach every screen of the application. A visitor without an active session can only see the login and sign-up screens; any other address sends them to the login screen.

**Why this priority**: Every other capability depends on knowing who the user is and which programs they own.

**Independent Test**: Register a new email, log out, log back in, and confirm that protected screens are reachable only while the session is active.

**Acceptance Scenarios**:

1. **Given** a visitor on the sign-up screen, **When** they submit a valid, unused email and a password that meets the password rules, **Then** an account is created and they are logged in.
2. **Given** an email that already belongs to any account (including a logically deleted one), **When** a visitor tries to register with it, **Then** registration is rejected with a message saying the email is already in use.
3. **Given** a registered user, **When** they submit the correct email and password on the login screen, **Then** a session starts and they land on their program list.
4. **Given** a registered user, **When** they submit a wrong password or unknown email, **Then** login fails with a generic message that does not reveal which of the two was wrong.
5. **Given** a visitor with no active session, **When** they open any screen other than login or sign-up, **Then** they are redirected to the login screen.
6. **Given** a logged-in user, **When** they log out, **Then** their session ends and protected screens are no longer reachable.

---

### User Story 2 - See and create my programs (Priority: P1)

A logged-in user sees a list of their programs. Each entry shows the program name, the trainee (if any), the coach (if any) and the date and time of the last update. The user can create a new program by giving it a name and a unit system (imperial or metric), and open any listed program.

**Why this priority**: The list is the entry point to every program; without creating a program nothing else can be built.

**Independent Test**: Log in, create two programs, and confirm both appear with correct names and last-update timestamps, ordered newest update first.

**Acceptance Scenarios**:

1. **Given** a logged-in user with no programs, **When** they open the program list, **Then** they see an empty state with an option to create a program.
2. **Given** a logged-in user, **When** they create a program with a name and a unit system, **Then** it appears in the list with its name and the creation date and time as its last update.
3. **Given** a user with several programs, **When** they open the list, **Then** each entry shows name, trainee (empty when not applicable), coach (empty when not applicable) and last update date and time, ordered by most recently updated first.
4. **Given** two users A and B, **When** user A opens the list, **Then** none of user B's programs appear.
5. **Given** a program the user edits, **When** they click Save, **Then** its last update in the list reflects the time of that edit.

---

### User Story 3 - Structure a program into training days and blocks (Priority: P1)

The owner opens a program and sees its weeks in order (Week 1, Week 2, …), each holding its days in order. Each day is either a rest day or a training day. A training day holds one or more blocks. Each block has a title, an optional description, a table of exercise rows, and a notes section below the table. The owner adds blocks through an "add new block" dialog with title and description fields, and can delete blocks.

**Why this priority**: Days and blocks are the skeleton every exercise row lives in.

**Independent Test**: In a program, add two weeks, add a training day and a rest day to Week 1, add two blocks to the training day, delete one, and confirm the structure displays correctly.

**Acceptance Scenarios**:

1. **Given** an owned program, **When** the owner adds a week, **Then** it is placed after the existing weeks and labeled with the next week number.
2. **Given** a week, **When** the owner adds a day, **Then** they choose whether it is a rest day or a training day, and it is placed after that week's existing days.
3. **Given** a program whose day labeling is "numbered", **When** days are displayed, **Then** each week's days are labeled Day 1, Day 2, … restarting in every week.
4. **Given** a program whose day labeling is "weekdays", **When** days are displayed, **Then** each day is linked to a weekday (Monday–Sunday), weekdays strictly increase within the week, and no weekday repeats within a week.
5. **Given** a rest day, **When** the owner views it, **Then** it shows as a rest day and offers no option to add blocks.
6. **Given** a training day, **When** the owner clicks "add new block" and submits a title (description optional), **Then** the block appears in that day with an empty table and an empty notes section.
7. **Given** the add-block dialog, **When** the owner submits without a title, **Then** the block is not created and the title field shows an error.
8. **Given** a block, **When** the owner deletes it and confirms, **Then** it disappears from the day, and once the owner clicks Save the deletion is recorded in the program history.
9. **Given** a block, **When** the owner writes in its notes section and clicks Save, **Then** the notes are shown under the block's table.

---

### User Story 4 - Define block columns and fill exercise rows (Priority: P1)

In editing mode, the owner adds columns to a block's table. Each column needs a name and a data type: exercise, sets, reps, weight (lbs or kg, following the program's unit system), percentage (of 1RM), RPE (1–10, displayed with an "@" prefix), or RIR (non-negative integer). The owner then adds rows; every row must name an exercise chosen from the exercise catalog.

**Why this priority**: The table is the actual training prescription; this is the core value of the product.

**Independent Test**: In a block, add columns Exercise, Sets, Reps, %1RM, Weight, RPE; add two rows; confirm validation rejects a row without an exercise and an RPE of 11.

**Acceptance Scenarios**:

1. **Given** a block in editing mode, **When** the owner adds a column with a name and a data type, **Then** the column appears in the table header.
2. **Given** a block that already has a column with a given name, **When** the owner adds another column with the same name (ignoring letter case), **Then** the column is rejected with a message that column names must be unique in the block.
3. **Given** a block that already has a row for Back Squat, **When** the owner adds or changes another row to Back Squat, **Then** the row is rejected with a message that the exercise is already in this block.
4. **Given** a block, **When** the owner adds a row without selecting an exercise, **Then** the row cannot be saved and the exercise cell shows an error.
5. **Given** an RPE cell, **When** the owner enters a value outside 1–10, **Then** it is rejected; valid values display as "@8", "@7.5", etc.
6. **Given** an RIR cell, **When** the owner enters a negative or non-integer value, **Then** it is rejected.
7. **Given** a row that has a percentage or RIR value, **When** the row has no weight value (entered or computed), **Then** the row cannot be saved and the weight cell shows that it is required.
8. **Given** a program in imperial units, **When** weight cells are shown, **Then** they display in lbs; in metric programs, in kg.
9. **Given** a program not in editing mode, **When** the owner views it, **Then** the tables are read-only and no column, row or block controls are shown.

---

### User Story 5 - View exercise details (Priority: P2)

From any exercise cell, the user opens a details dialog showing the exercise name, its instructions, images of the execution, and the equipment required listed below.

**Why this priority**: Helps users perform movements correctly, but programs are usable without it.

**Independent Test**: Click an exercise in a row and confirm the dialog shows name, instructions, execution images and equipment.

**Acceptance Scenarios**:

1. **Given** a row with an exercise, **When** the user clicks the exercise, **Then** a dialog shows its name, step-by-step instructions, execution images and, below them, the required equipment.
2. **Given** an exercise with no equipment listed in the catalog, **When** its dialog opens, **Then** the equipment section reads "No equipment required" (or equivalent for "body only").
3. **Given** an exercise whose images cannot be loaded, **When** the dialog opens, **Then** name, instructions and equipment still appear, with a placeholder where images would be.
4. **Given** the exercise picker in editing mode, **When** the owner types part of an exercise name, **Then** matching catalog exercises are offered for selection.

---

### User Story 6 - Program 1RMs and computed weights / RPE (Priority: P2)

The owner records a one-rep max (1RM) for any exercise used in the program, either directly or estimated from a rep-max test (weight × reps). When creating a weight column, the owner may bind it to a percentage column; the working weight is then calculated from the exercise's 1RM. RPE can also be computed from the row's weight and reps relative to the 1RM, or entered manually.

**Why this priority**: Automates the most common percentage-based programming math, but programs work with manual values.

**Independent Test**: Set a 1RM of 100 kg for Back Squat, bind Weight to %1RM, enter 80% in a row, and confirm the weight shows 80 kg; switch RPE to computed and confirm a value appears from weight and reps.

**Acceptance Scenarios**:

1. **Given** a program, **When** the owner sets a 1RM for an exercise, **Then** that value applies to every row using that exercise in the program.
2. **Given** a rep-max entry (e.g. 90 kg × 5), **When** the owner asks to estimate the 1RM, **Then** an estimated 1RM is calculated and can be saved as the exercise's 1RM.
3. **Given** a weight column bound to a percentage column and an exercise with a 1RM, **When** a percentage is entered, **Then** the weight is computed as that percentage of the 1RM, shown in the program's unit system.
4. **Given** a bound weight column and an exercise with no 1RM, **When** a percentage is entered, **Then** the weight cell shows that a 1RM is missing for that exercise and offers to set it.
5. **Given** a row with weight, reps and an exercise with a 1RM, **When** RPE is set to computed, **Then** an RPE between 1 and 10 is displayed; **When** the owner types a value instead, **Then** the manual value is kept and marked as manual.
6. **Given** a changed 1RM, **When** the program is viewed, **Then** all bound weights and computed RPEs for that exercise reflect the new 1RM.
7. **Given** a program whose unit system is imperial, **When** calculations run, **Then** results are correct in lbs (values are converted as needed before and after calculation).

---

### Edge Cases

- Registering with an email differing only by letter case from an existing one is treated as the same email and rejected.
- A session that expires while the user has an unsaved draft: on Save the user is told to log in again, and the draft is not silently discarded before they can re-authenticate.
- Discard with unsaved changes asks for confirmation, then restores the last saved state.
- Save with any invalid cell or row is blocked; the invalid fields are highlighted and nothing is saved.
- A user opens a link to a program they do not own: they see a "not found" message, with no indication of whether the program exists.
- Deleting the last block of a training day leaves an empty training day (allowed).
- Changing a day from training to rest when it contains blocks requires confirmation, and the blocks are removed (recorded in history).
- Removing a column that a weight binding depends on removes the binding; affected weights revert to manual entry with their last computed value kept.
- Changing a column's data type when rows already hold values: values that are invalid for the new type are cleared after confirmation.
- Exercise picker returns no match: the user sees "No exercises found".
- Percentage values above 100% are allowed (e.g. overloads) but must be greater than 0.
- Computed RPE outside 1–10 is shown clamped to the 1–10 range.
- In weekday labeling, a week already holding a Sunday day (or 7 days) cannot take another day; the owner adds a new week instead.
- Removing a week asks for confirmation and removes its days and blocks (recorded in history on Save); remaining weeks are renumbered.
- Switching a program from numbered to weekday labeling when a week has more than 7 days is blocked until that week is reduced to 7 days or fewer.

## Requirements *(mandatory)*

### Functional Requirements

**Authentication and access**

- **FR-001**: System MUST let a visitor register with an email address and a password.
- **FR-002**: System MUST reject registration when the email (compared case-insensitively) already belongs to any account, including logically deleted ones.
- **FR-003**: System MUST require passwords of at least 8 characters.
- **FR-004**: System MUST let a registered user log in with email and password and start a session, and log out to end it.
- **FR-005**: System MUST show only the login and sign-up screens to visitors without an active session and redirect every other request to login.
- **FR-006**: System MUST NOT reveal on failed login whether the email or the password was wrong.
- **FR-007**: System MUST let users view and modify only programs they own; requests for any other program MUST be refused as not found.

**Program list**

- **FR-008**: Users MUST be able to create a program with a name and a unit system (imperial or metric).
- **FR-009**: System MUST list the user's programs showing name, trainee, coach and last update date and time, most recently updated first. In this iteration only owned programs exist, so the Trainee and Coach columns are always shown and always empty (displayed as "—").
- **FR-010**: System MUST update a program's last-update timestamp on every Save of the program or its contents.

**Program structure**

- **FR-011**: A program MUST contain an ordered list of weeks (Week 1…N); each week MUST contain an ordered list of days, each either a rest day or a training day. Owners MUST be able to add and remove weeks and days.
- **FR-012**: A program MUST use one day-labeling mode: numbered (Day 1, Day 2, … restarting in each week) or weekdays (each day linked to a weekday Monday–Sunday, strictly increasing within its week, with no weekday repeated in a week; a week therefore holds at most 7 days in this mode).
- **FR-013**: A training day MUST be able to contain zero or more blocks; a rest day MUST contain none.
- **FR-014**: Owners MUST be able to add a block to a training day through an "add new block" dialog with a required title and an optional description.
- **FR-015**: Owners MUST be able to delete a block after confirming.
- **FR-016**: Each block MUST have a notes section shown below its table that the owner can write and edit.
- **FR-017**: The program detail MUST offer a viewing mode (read-only) and an editing mode available to users with edit permission.
- **FR-017a**: All changes made in editing mode (weeks, days, blocks, block deletion, columns, rows, values, notes, 1RMs) MUST stay an unsaved draft until the owner clicks Save, which applies them together, or Discard, which drops them all. Leaving the program, logging out or closing the page with unsaved changes MUST show a warning first.

**Block tables**

- **FR-018**: In editing mode, owners MUST be able to add, rename, reorder and remove columns; each column MUST have a name and one data type: exercise, sets, reps, weight, percentage, RPE, or RIR.
- **FR-019**: Column names MUST be unique within a block (case-insensitive).
- **FR-019a**: Every block MUST have exactly one exercise column, created with the block, which can be renamed but not removed or retyped. Each other column type MUST appear at most once per block.
- **FR-020**: Every row MUST have an exercise selected from the exercise catalog; a row without one MUST NOT be saved.
- **FR-020a**: Each row MUST represent one exercise; its values (sets, reps, weight, percentage, RPE, RIR) apply identically to every set of that row.
- **FR-020b**: An exercise MUST appear at most once per block; adding or changing a row to an exercise already present in the same block MUST be rejected. The same exercise MAY appear in different blocks.
- **FR-021**: Weight values MUST be non-negative numbers expressed in the program's unit (lbs for imperial, kg for metric).
- **FR-022**: Percentage values MUST be greater than 0.
- **FR-023**: RPE values MUST be between 1 and 10 in half-point steps and MUST be displayed with an "@" prefix.
- **FR-024**: RIR values MUST be non-negative integers.
- **FR-025**: Sets and reps values MUST be positive integers.
- **FR-026**: A row with a percentage or RIR value MUST have a weight value (entered or computed) to be saved.

**Exercise catalog**

- **FR-027**: System MUST provide a searchable exercise catalog sourced from the free-exercise-db dataset.
- **FR-028**: Clicking an exercise MUST open a dialog showing its name, instructions, execution images and, below them, the required equipment.

**1RM and calculations**

- **FR-029**: Owners MUST be able to set a 1RM per exercise for a program, entered directly or estimated from a weight × reps rep-max entry.
- **FR-030**: When creating or editing a weight column, owners MAY bind it to a percentage column in the same block; bound weights MUST be computed as percentage × the exercise's 1RM.
- **FR-031**: Bound weights for exercises without a 1RM MUST show a "1RM missing" indicator instead of a value.
- **FR-032**: RPE MUST be either computed from the row's weight, reps and the exercise's 1RM, or entered manually; the cell MUST show which.
- **FR-033**: Calculations MUST convert values to the units the formulas expect and present results in the program's unit system.
- **FR-034**: Changing a 1RM MUST update every bound weight and computed RPE that depends on it.

**Auditability and integrity**

- **FR-035**: Every Save of a program MUST be recorded in the program's history as exactly one hash-chained entry covering all changes in that save (weeks, days, structure, columns, rows, values, notes, 1RMs, block deletion), without destroying earlier states.
- **FR-036**: Deleting a program or an account MUST be logical only; no program or account data is physically removed.

### Key Entities

- **User account**: A person who can log in. Unique email, password credential, logical-deletion marker.
- **Program**: Owned by one user. Name, unit system (imperial/metric), day-labeling mode (numbered/weekdays), last-update timestamp, logical-deletion marker; optional trainee and coach references (not populated in this iteration).
- **Week**: Belongs to a program. Position (week number).
- **Day**: Belongs to a week. Position, type (rest/training), weekday when the program uses weekday labeling.
- **Block**: Belongs to a training day. Position, title, optional description, notes.
- **Column**: Belongs to a block. Position, name (unique in block), data type, optional binding to a percentage column (weight columns only).
- **Row**: Belongs to a block. Represents one exercise prescription: position, exercise reference (required, unique within the block), one value per column (a single sets, reps, weight, percentage, RPE and RIR value shared by all its sets); RPE values flagged as computed or manual.
- **Exercise**: Catalog entry from free-exercise-db. Name, instructions, images, equipment.
- **Program 1RM**: A program's one-rep max for one exercise, with optional source rep-max (weight × reps).
- **History entry**: Ordered, hash-chained record of a program change: content, owner, previous hash, timestamp.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new user can register and reach their empty program list in under 1 minute.
- **SC-002**: A user can create a program with one week, one training day, one block, five columns and three exercise rows in under 5 minutes.
- **SC-003**: 100% of attempts to open protected screens without a session end on the login screen.
- **SC-004**: 100% of attempts to read or change another user's program are refused.
- **SC-005**: Computed working weights match the expected percentage × 1RM value to within 0.1 of the display unit in 100% of test cases, in both unit systems.
- **SC-006**: Exercise search shows matching results within 1 second of typing for the full catalog.
- **SC-007**: The exercise details dialog opens with name, instructions and equipment visible within 1 second.
- **SC-008**: 100% of invalid values (missing exercise, duplicate exercise in a block, out-of-range RPE, negative RIR, duplicate column name, missing required weight) are blocked with a field-level message.
- **SC-009**: Every Save produces exactly one new history entry, and the history chain verifies end to end.

## Assumptions

- **Coaching is out of scope this iteration**: per the non-goals, no coach–trainee links, sharing or hub exist yet. Every program is owned by its creator; the list's trainee and coach fields and coach permissions are defined in the data and permission rules but stay empty and unexercised until coaching is built. The constitution's trainee/coach rules (R-02 to R-06, R-09, R-13, R-15 to R-18) are not exercised here and are not contradicted.
- "Every field in the block's table must be unique" means both column names and exercises are unique within a block (see Clarifications).
- Sets and reps are added as column types because computing RPE from weight and reps requires a reps value.
- Program creation (name and unit system) is included, since blocks need a program to live in; program renaming and logical deletion are included as minimal management.
- Notes in this iteration are owner-written; trainee notes arrive with coaching.
- The exercise catalog (data and images) is available inside the system without depending on an outside service at run time.
- Working-weight-from-percentage and RPE calculations use the formulas of the @finegym/fitness-calc library; 1RM estimation from a rep max uses the formulas from barbell-1rm-plate-kit.
- Sessions expire after a period of inactivity (industry-standard default, e.g. 7 days); password reset and email verification are out of scope.
- Web only, dark theme by default, per the project constitution.
