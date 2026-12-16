# Feature Specification: Set Tables, Drag Sorting and Custom Exercises

**Feature Branch**: `002-sets-sorting-custom-exercises`

**Created**: 2026-12-16

**Status**: Draft

## Clarifications

### Session 2026-12-16

- Q: Who can see user-created exercises? → A: Only the user who created them.
- Q: Should weight and %1RM be linked automatically whenever a block has both columns? → A: Yes, always. The checkbox is removed and typing in either fills in the other.
- Q: When an exercise's 1RM changes, which value of a set stays the same? → A: Whichever was typed last in that set; the other is recalculated.
- Q: Should RPE always be calculated, or can it still be typed by hand? → A: Calculated by default; typing a value overrides it, and the user can switch back to calculated.
- Q: When a saved set's typed weight and percentage do not match the 1RM, which is kept? → A: The percentage; the weight is recalculated.

**Input**: User description: "Exercises become containers for a table of sets (create, edit, delete, duplicate, sort; the Sets column is removed). Sets, exercises, blocks, training days and weeks are sortable by drag handle in edit mode by owners or coaches. Users can create catalog exercises from a dialog opened from the exercise selection dialog (all catalog fields, name-derived id, a new primary key, creator recorded, new exercise selected on creation) and upload images for them, stored on the server under /uploads. Non-goals: hub publishing, sharing, coaching or any user-to-user interaction; cloud or external image storage."

This feature builds on [001-program-builder-core](../001-program-builder-core/spec.md). Requirements from 001 stay in force unless listed under "Changes to 001".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Prescribe each set of an exercise individually (Priority: P1)

Inside a block, each exercise is a container holding its own table of sets. Each line of that table is one set with its own values (reps, weight, percentage, RPE, RIR, according to the block's columns), so the owner can write ramping sets, top sets and back-off sets. The owner adds, edits, duplicates and deletes sets.

**Why this priority**: It changes the core shape of a training prescription; the other stories build on it.

**Independent Test**: Add an exercise to a block, give it three sets with different reps and weights, duplicate one, delete one, save, and confirm the saved program shows exactly those sets.

**Acceptance Scenarios**:

1. **Given** a block in editing mode, **When** the owner adds an exercise, **Then** it appears as a container with one empty set.
2. **Given** an exercise container, **When** the owner adds a set, **Then** an empty set is placed after the existing ones and sets are numbered 1, 2, 3, …
3. **Given** a set with values, **When** the owner clicks its duplicate button, **Then** a copy with the same values appears directly below it and can be edited independently.
4. **Given** a set, **When** the owner deletes it, **Then** it disappears and the remaining sets are renumbered.
5. **Given** three sets of one exercise, **When** the owner enters different reps and percentages in each, **Then** each set keeps its own values and computes its own weight and RPE.
9. **Given** a block with weight and percentage columns and an exercise with a 1RM, **When** the owner types a weight in a set, **Then** the percentage is calculated; **When** they type a percentage, **Then** the weight is calculated; in both cases a calculated RPE is updated afterwards.
6. **Given** a block, **When** the owner adds or removes a column, **Then** every exercise's set table in that block gains or loses that column.
7. **Given** a program saved before this feature with an exercise prescribing "4 sets", **When** it is opened, **Then** that exercise shows 4 sets, each with the previous values.
8. **Given** a program not in editing mode, **When** it is viewed, **Then** set tables are read-only with no add, duplicate, delete or drag controls.

---

### User Story 2 - Reorder the program by dragging (Priority: P2)

In editing mode, the owner reorders weeks, days, blocks, exercises and sets by dragging a handle.

**Why this priority**: Reorganising is frequent while writing a program, and without it the owner must delete and retype. Programs are still usable without it.

**Independent Test**: In a program with at least two of each item, drag one item of each of the five kinds to a new position, save, reload and confirm the new order.

**Acceptance Scenarios**:

1. **Given** editing mode, **When** the owner drags a set, exercise, block, day or week by its handle and drops it at another position among its siblings, **Then** the order updates immediately and moved items keep all their contents.
2. **Given** reordered weeks or numbered days, **When** the drop completes, **Then** week and day labels are renumbered by their new positions.
3. **Given** a week using weekday labeling with days on Monday, Wednesday and Friday, **When** the owner drags the Friday day to the top, **Then** that day's contents become Monday's and the week still reads Monday, Wednesday, Friday in order.
4. **Given** a reordered draft, **When** the owner clicks Discard and confirms, **Then** the last saved order returns; **When** they click Save instead, **Then** the new order is kept and recorded in history.
5. **Given** a view-only program or a user without edit permission, **When** it is displayed, **Then** no drag handles are shown.
6. **Given** a keyboard user with focus on a drag handle, **When** they pick the item up, move it and drop it using the keyboard, **Then** the result matches dragging with a pointer.

---

### User Story 3 - Add a missing exercise to the catalog (Priority: P3)

When the exercise the owner needs is not in the catalog, or is performed very differently from the listed one, they open a creation dialog from the exercise selection dialog, fill in the exercise's details and create it. The new exercise is selected straight away.

**Why this priority**: The seeded catalog covers most needs; this removes the dead end for the rest.

**Independent Test**: From the exercise selection dialog, create an exercise, confirm it is selected for the block, save the program, and find the exercise again by searching.

**Acceptance Scenarios**:

1. **Given** the exercise selection dialog, **When** the owner clicks the create button, **Then** a creation form opens offering every catalog field.
2. **Given** a filled form with a name, **When** the owner submits it, **Then** the exercise is added to the catalog, recorded as created by that user, and selected for the exercise being added or changed.
3. **Given** the name of an existing exercise, **When** the owner creates another with that name, **Then** both exist as separate exercises and can be told apart in search results.
4. **Given** a form without a name, **When** it is submitted, **Then** nothing is created and the name field shows an error.
5. **Given** a newly created exercise, **When** the owner discards the program draft, **Then** the exercise remains in the catalog.
6. **Given** an exercise created by user A, **When** user B searches the catalog or requests that exercise or its images directly, **Then** it is not listed and the request is answered as not found.

---

### User Story 4 - Show how a custom exercise is performed (Priority: P4)

While creating an exercise, the owner uploads image files that illustrate its execution. They appear in the exercise details dialog like the images of seeded exercises.

**Why this priority**: Improves custom exercises but is not needed to use them.

**Independent Test**: Create an exercise with two images, open its details dialog, confirm both show, restart the application and confirm they still show.

**Acceptance Scenarios**:

1. **Given** the creation form, **When** the owner attaches valid images and submits, **Then** the details dialog of the new exercise shows them in the order chosen.
2. **Given** a file that is not an accepted image type or is too large, **When** it is attached, **Then** it is rejected with a message stating the accepted types and size, and the rest of the form is kept.
3. **Given** an upload that fails during submission, **When** the error is shown, **Then** no partial exercise is created and the form keeps what was typed.
4. **Given** a visitor without a session, **When** they request an uploaded image, **Then** it is refused.

---

### Edge Cases

- An exercise whose sets have all been deleted stays in its block, shows an empty state and can receive new sets.
- Removing an exercise from a block removes its sets (part of the same draft, undone by Discard).
- Changing the exercise of a container keeps its sets; computed weights and RPEs are recalculated with the new exercise's 1RM, or show "1RM missing".
- Dropping an item outside a valid position returns it to where it was, with no change to the draft.
- Items cannot be dragged into a different parent (for example, a set into another exercise or a block into another day).
- Dragging a list longer than the screen scrolls it automatically.
- Without a 1RM, the typed weight or percentage is kept and the other shows "1RM missing". A saved set that already holds both keeps both until a 1RM is set.
- A name with no usable characters for the name-derived identifier is rejected with a field-level message.
- A session that expires while the creation form is open: the user can log in again without losing the program draft.
- A file whose extension says image but whose content is not one is rejected.
- Existing history entries are never rewritten by the change to set tables; the history chain still verifies.

## Requirements *(mandatory)*

### Functional Requirements

**Set tables**

- **FR-001**: Each exercise in a block MUST be a container holding an ordered list of zero or more sets, displayed as a table.
- **FR-002**: Set tables MUST use the block's columns (reps, weight, percentage, RPE, RIR), shared by all exercises in the block; each set MUST hold its own values.
- **FR-003**: The Sets column type MUST be removed; the number of sets is the number of lines in the table.
- **FR-004**: Users with edit permission MUST be able to add, edit, duplicate, delete and reorder sets.
- **FR-005**: Duplicating a set MUST place a copy with the same values and manual/computed markings directly below the original.
- **FR-006**: All value rules of 001 (ranges, weight required when percentage or RIR is present, weight bindings, computed RPE, unit handling) MUST apply to each set independently, and errors MUST identify the set and field.
- **FR-007**: Programs saved before this feature MUST be converted without loss: an exercise with a Sets value of N gets N sets with identical values; one without a Sets value gets one set. The only values that may change are the weights covered by FR-027.

**Weight and %1RM**

- **FR-024**: In a block with both a weight and a percentage column, the two values of each set MUST always be linked: entering either one MUST calculate the other from the exercise's 1RM. There is no option to turn the link off. RPE, when present, MUST be calculated after the weight and percentage are resolved.
- **FR-025**: Each set MUST remember which of weight or percentage was typed last. That value is kept as typed, and the other is recalculated whenever the exercise's 1RM changes.
- **FR-027**: In a saved set holding both a typed weight and a typed percentage that do not match the 1RM, the percentage MUST be kept and the weight recalculated.
- **FR-026**: RPE MUST be calculated by default. A typed RPE MUST override the calculated one until the user switches that set back to calculated, and the cell MUST show which of the two it is.

**Sorting**

- **FR-008**: In editing mode, users with edit permission MUST be able to reorder, by drag handle, weeks within a program, days within a week, blocks within a day, exercises within a block and sets within an exercise.
- **FR-009**: Drag handles MUST work with pointer, touch and keyboard, and MUST NOT appear outside editing mode or to users without edit permission.
- **FR-010**: With weekday labeling, reordering days MUST keep the week's weekdays in increasing order: the moved days take on the weekday of their new position.
- **FR-011**: Reorders MUST be part of the unsaved draft, applied by Save and dropped by Discard like any other edit.

**Exercise catalog**

- **FR-012**: The exercise selection dialog MUST offer a button that opens an exercise creation dialog.
- **FR-013**: The creation form MUST offer name, instructions, images, equipment, category, level, force, mechanic, primary muscles and secondary muscles. Name is required; the others are optional. Category, level, force, mechanic, equipment and muscles MUST be chosen from the values the catalog already uses.
- **FR-014**: Each exercise MUST have a system-assigned identifier that is unique across the catalog and is what programs and 1RMs refer to. Seeded exercises and existing references MUST be carried over to it.
- **FR-015**: Each exercise MUST also keep a name-derived identifier in the same format as the seeded catalog (for example `Barbell_Squat`), generated automatically; it MUST NOT be required to be unique.
- **FR-016**: The system MUST record which user created each exercise. Seeded exercises have no creator.
- **FR-017**: A created exercise MUST be saved to the catalog immediately and selected in the context the creation dialog was opened from.
- **FR-018**: User-created exercises MUST be visible to only the user who created them: other users MUST NOT find them in search, open their details or images, or add them to a program. Seeded exercises stay visible to every user
- **FR-019**: Search results MUST let users tell same-named exercises apart, showing at least equipment, a "custom" marker for user-created ones, and access to their details.

**Image upload**

- **FR-020**: The creation form MUST accept up to 5 image files (JPEG, PNG, WebP or GIF), each at most 5 MB, validated by file content.
- **FR-021**: Uploaded images MUST be stored as files on the application server in a directory named `/uploads`, under system-generated names, and MUST survive application restarts and redeployments. No cloud or external storage service is used.
- **FR-022**: Uploaded images MUST be served only to the exercise's creator, with an active session.
- **FR-023**: An exercise and its images MUST be created together or not at all.

### Changes to 001

- **FR-018 (001)**: the Sets type is removed; the exercise is no longer a user-added column but the container of each set table.
- **FR-019a (001)**: each non-exercise column type still appears at most once per block.
- **FR-020a (001)**: replaced by FR-001 and FR-002 (values are per set).
- **FR-020b (001)**: unchanged; an exercise appears at most once per block.
- **FR-030 (001)**: replaced by FR-024 (the link is automatic and works in both directions).
- **FR-032 (001)**: replaced by FR-026 (calculated is the default).
- **FR-026 (001)**: applies per set.
- **FR-027 (001)**: each user's catalog contains the seeded exercises plus the ones they created.

### Key Entities

- **Exercise (in a block)**: A position in a block that refers to one catalog exercise and holds its sets.
- **Set**: Belongs to an exercise in a block. Position and one value per block column, with computed/manual marking for weight, percentage and RPE.
- **Catalog exercise**: Unique identifier, name-derived identifier, name, instructions, images, equipment, category, level, force, mechanic, primary and secondary muscles, creator (empty for seeded ones).
- **Uploaded image**: A file in `/uploads` belonging to one user-created exercise, with its display order.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user can write an exercise with 5 sets of differing values in under 1 minute.
- **SC-002**: After conversion, 100% of existing programs show the same prescription as before (same exercises, set counts and values), except weights recalculated under FR-027.
- **SC-003**: Moving any set, exercise, block, day or week to a new position among its siblings takes one drag, with the new order visible within 1 second.
- **SC-004**: 100% of saved reorders appear in the same order after reloading.
- **SC-005**: A user can create an exercise with a name, instructions and one image, and have it selected, in under 2 minutes.
- **SC-006**: 100% of rejected uploads (wrong type or too large) show a message stating why, and create nothing.
- **SC-007**: 100% of uploaded images are still displayed after the application is restarted and redeployed.
- **SC-008**: 100% of attempts to find, open or use another user's exercise or its images are refused.

## Assumptions

- **Permissions**: only owners exist in this iteration. "Coaching permissions" are defined as edit permission but not exercised, per the non-goals. Trainees never get sorting or set-structure controls (R-04).
- Columns stay defined per block, not per exercise.
- A calculated percentage or weight is rounded to one decimal.
- Freezing values against a past 1RM (for example after a retest) is out of scope; it is listed in `TODO.md`.
- Sorting is limited to siblings under the same parent; moving items between parents is out of scope.
- Keyboard and touch operation of drag handles is included as baseline accessibility.
- Only duplication of sets is added; duplicating exercises, blocks, days or weeks is out of scope.
- Editing and deleting catalog exercises, and changing their images after creation, are out of scope.
- The name-derived identifier replaces spaces and slashes with underscores and drops other characters that are not letters, digits, underscores or hyphens.
- Making custom exercises visible to others (for example when programs are shared) is left to the feature that adds sharing.
- Set changes and reorders are covered by the existing one-history-entry-per-Save rule (R-08).

## Dependencies

- **Constitution**: version 1.1.0 allows local file storage in `/uploads`, provided by the single Docker Compose setup (R-01).
