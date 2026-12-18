# Feature Specification: Time, Distance and Power Metrics, Display Units, Status Highlighting, Set Notes and Weight Rounding

**Feature Branch**: `004-metrics-status-notes-rounding`

**Created**: 2026-12-16

**Status**: Draft

## Clarifications

### Session 2026-12-16

- Q: Is weight rounding a shared setting stored in the program, or a personal setting for each viewer? → A: Personal for each viewer. It changes only the weights that viewer sees and types; it never changes the program on its own.
- Q: On a coached copy, can the coach edit set Notes, given R-03 (the owner always has full edit permission)? → A: Yes. The trainee can edit set Notes, and the coach keeps owner rights to edit them too. No constitution change.
- Q: Is a viewer's display unit choice remembered, and at what scope? → A: Remembered for the user across all their programs: one weight unit and one distance unit preference.
- Q: Where are display units and rounding kept? → A: Not in the database. They are kept in the browser's local storage on the user's device, never sent to or stored by the server.
- Q: Status text is hard to read in one theme for each color. Should the colors change per theme? → A: Keep #2EA043 and #0969DA as theme colors and row tints in both themes; status text uses a readable variant where needed: #1A7F37 for Completed in the light theme, #4493F8 for Attempted in the dark theme.
- Q: Should Time values allow fractions of a second? → A: Yes, optional hundredths of a second (m:ss.tt), shown only when entered.
- Q: When a user's weight rounding is on, should the app mark the weights shown rounded? → A: Both: a block label such as "Rounded to 2.5 kg" next to the selector, and a marker on each rounded weight cell whose hover shows the exact stored value.
- Q: When a set is marked Attempted, must a failure reason be entered? → A: No, it is optional; an Attempted set with no reason is allowed.

**Input**: User description: "Time, distance and power metrics as exercise columns (time in minutes and seconds, power in watts, distance in meters, yards, inches or feet). Units are a view-only choice available in viewing and editing mode; values are stored in the metric system and converted for display, weight included (lbs or kg). Status highlighting: Completed tints the status text and the row in success green #2EA043, Attempted in info blue #0969DA, the row background at 8% opacity, Pending unchanged; both colors become theme colors. Block notes are renamed Coach Notes; every set gets a permanent notes column editable only by the trainee, and the notes shown for Attempted sets become a justification for the failed set. Weight rounding (None, 1, 1.5, 2, 2.5, 5) can be chosen by the owner or the trainee in both modes; when on, weight is derived from %1RM and rounded, or, without %1RM in the block, rounded whenever it changes. Non-goals: no other metrics, no other statuses."

This feature builds on [001-program-builder-core](../001-program-builder-core/spec.md), [002-sets-sorting-custom-exercises](../002-sets-sorting-custom-exercises/spec.md) and [003-sharing-duplication-completion](../003-sharing-duplication-completion/spec.md). Requirements from 001, 002 and 003 stay in force unless listed under "Changes to 001, 002 and 003".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Time, distance and power columns (Priority: P1)

In editing mode, a user with edit permission adds Time, Distance or Power columns to a block, next to the existing types. A coach programs a 2,000 m row in under 7:30 at 250 W, or a 400 yd carry, and the trainee sees exactly that.

**Why this priority**: The app tracks performance beyond strength (constitution preamble: cardio, power, speed). Without these columns, conditioning work cannot be programmed at all.

**Independent Test**: In a block, add Time, Distance and Power columns; enter 7:30, 2000 m and 250 W in a set; save, reload and confirm the values; confirm 7:75, a negative distance and a non-numeric power are refused.

**Acceptance Scenarios**:

1. **Given** a block in editing mode, **When** the user adds a column, **Then** Time, Distance and Power are offered as types alongside the existing ones, each at most once per block.
2. **Given** a Time column, **When** the user enters minutes and seconds (for example 7:30), **Then** the value is saved and shown as minutes:seconds, with seconds always shown as two digits (7:05, not 7:5).
3. **Given** a Time column, **When** the user enters 0:10.5, **Then** it is saved and shown as 0:10.50; a value with no fraction, such as 7:30, is shown without hundredths.
4. **Given** a Time column, **When** the user enters seconds of 60 or more, more than two decimal places, a negative value or text, **Then** the set is refused with a message naming the set and field.
5. **Given** a Power column, **When** the user enters 250, **Then** the value is saved and shown as 250 W.
6. **Given** a distance unit preference of yards, **When** the user enters 400 in a Distance column, **Then** the value is saved and shown as 400 yd, and shown as 365.76 m if the user switches their distance unit to meters.
7. **Given** a Time, Distance or Power column, **When** the user marks it feedbackable, **Then** performed values can be recorded in it exactly as in other feedbackable columns (003 FR-008b).

---

### User Story 2 - Status highlighting (Priority: P1)

Anyone viewing a program sees at a glance which sets are done: a Completed set has green status text and a faint green row, an Attempted set has blue status text and a faint blue row, and Pending sets look as they do today.

**Why this priority**: Small, independent and visible to every user on every program. It makes the status feature from 003 readable during a session.

**Independent Test**: Mark one set Completed, one Attempted and leave one Pending; confirm the colors of status text and row background in viewing and editing mode.

**Acceptance Scenarios**:

1. **Given** a set marked Completed, **When** the table is shown, **Then** the status text is success green (#1A7F37 in the light theme, #2EA043 in the dark theme) and the row background is #2EA043 at 8% opacity.
2. **Given** a set marked Attempted, **When** the table is shown, **Then** the status text is info blue (#0969DA in the light theme, #4493F8 in the dark theme) and the row background is #0969DA at 8% opacity.
3. **Given** a set marked Pending, **When** the table is shown, **Then** neither its status text nor its row background changes from the default.
4. **Given** a set whose status changes, **When** the new status is selected, **Then** the highlighting updates at once, without saving or reloading.
5. **Given** the application theme, **When** any screen uses a success or info color, **Then** success green #2EA043 and info blue #0969DA are available as named theme colors.

---

### User Story 3 - Coach Notes and set notes (Priority: P2)

The block notes section is labeled "Coach Notes". Every set gets its own Notes column, always visible, where the trainee writes how the set went. The text box that appears when a set is Attempted becomes "Failure reason", the justification for why the set was not completed.

**Why this priority**: Trainees need to give feedback on any set, not only failed ones; separating the failure reason keeps both kinds of feedback meaningful.

**Independent Test**: As a trainee on a coached copy, write a note on a Completed set and a failure reason on an Attempted set; confirm the coach sees both, and that the block section reads "Coach Notes".

**Acceptance Scenarios**:

1. **Given** any block, **When** it is shown in any mode, **Then** its notes section is labeled "Coach Notes" instead of "Notes".
2. **Given** any set table, **When** it is shown, **Then** it has a Notes column for every set, whatever the set's status.
3. **Given** a coached copy, **When** the trainee types in a set's Notes cell in viewing mode, **Then** the note is saved at once and recorded in history.
4. **Given** a coached copy, **When** the coach opens it, **Then** the coach sees each set's note and, as owner, can also edit it (R-03).
5. **Given** a set marked Attempted, **When** the table is shown, **Then** a Failure reason field is offered for that set, holding the text formerly called set notes.
6. **Given** an existing set with notes written before this feature, **When** it is shown, **Then** that text appears as its failure reason, not as a set note.

---

### User Story 4 - Display units (Priority: P2)

A coach programs in kilograms and meters; the trainee prefers pounds and yards. Each user picks a weight unit and a distance unit in viewing or editing mode, without changing any program. Every value converts on the spot, and the choice follows the user to all their programs on that device.

**Why this priority**: Shared and coached programs cross unit habits. Conversion is display-only, so it is safe for any viewer, but it depends on every value being stored in one unit system.

**Independent Test**: In a metric program, switch weight to lbs and confirm 100 kg shows as 220.46 lbs; switch distance through yards, feet and inches; open another program and confirm the same units are used; reload and confirm they are remembered; switch back and confirm the original values reappear exactly; confirm the program's history has no new entry.

**Acceptance Scenarios**:

1. **Given** a program, **When** any viewer selects lbs or kg, **Then** every weight in every program they open, prescribed and performed, 1RMs included, is shown in the selected unit.
2. **Given** a program, **When** any viewer selects meters, yards, feet or inches, **Then** every distance in every program they open is shown in the selected unit.
3. **Given** a user with view-and-copy access, **When** they change a unit, **Then** the display changes, and nothing in the program is modified.
4. **Given** a chosen display unit, **When** a user with edit permission types a value, **Then** it is read in the displayed unit and stored as its metric equivalent.
5. **Given** a value converted to another unit and back, **When** it is shown again in its original unit, **Then** it shows exactly the value that was entered.
6. **Given** a user who chose lbs, **When** they reload the page or open another program on the same device, **Then** weights are still shown in lbs.
7. **Given** an existing imperial program and a user with no unit preference, **When** it is opened after this feature ships, **Then** its weights show the same values in lbs as before.

---

### User Story 5 - Weight rounding (Priority: P3)

A trainee loads plates in 2.5 kg steps, so they set their weight rounding to 2.5 on a block. The weights they see derived from %1RM now come out as loadable numbers, and weights they type snap to the nearest step. The coach, who has not chosen rounding, keeps seeing the exact values.

**Why this priority**: A convenience on top of existing weight and %1RM calculations; valuable but not blocking.

**Independent Test**: With a 1RM of 142 kg and 75% in a set, confirm weight shows 106.5 kg with rounding None and 107.5 kg with rounding 2.5, that the weight cell cannot be typed in, and that another user still sees 106.5 kg. In a block without %1RM, type 101 with rounding 5 and confirm 100 is saved.

**Acceptance Scenarios**:

1. **Given** a block with a weight column, **When** any user who can open the program opens the rounding selector in viewing or editing mode, **Then** the options are None, 1, 1.5, 2, 2.5 and 5.
2. **Given** a user's rounding other than None on a block with weight and %1RM columns, **When** a set has a percentage and its exercise has a 1RM, **Then** that user sees the weight calculated from the percentage and 1RM, then rounded to the nearest multiple of the increment, and the weight cell is not typeable for them.
3. **Given** a user's rounding other than None on a block without a %1RM column, **When** that user enters or changes a weight, **Then** it is rounded to the nearest multiple of the increment before it is saved.
4. **Given** a user's rounding on a block, **When** another user opens the same block, **Then** the other user sees weights according to their own rounding choice, not the first user's.
5. **Given** rounding set back to None, **When** sets are shown, **Then** weights show their stored values and weight is typeable again as in 002.
6. **Given** a user who set rounding on a block, **When** they reload the page on the same device, **Then** the rounding choice is still applied.
7. **Given** a user's rounding of 2.5 with kg shown, **When** the block is shown, **Then** a label "Rounded to 2.5 kg" appears next to the rounding selector, and each weight shown rounded carries a marker whose hover shows the exact stored value (for example 106.5 kg).

---

### Edge Cases

- Time of 0:00 is allowed. Time above 999:59.99 is refused. More than two decimal places is refused, not rounded. Hours are entered as minutes (1 hour 5 minutes is 65:00).
- A Time value typed without a colon (for example 90 or 10.5) is read as seconds and shown as 1:30 or 0:10.50.
- Distance and power must be non-negative. Power is a whole number of watts; distance allows up to two decimals in the displayed unit.
- Conversions shown to the user use two decimals at most, trailing zeros dropped (220.46 lbs, 365.76 m, 100 kg).
- Two viewers of the same program can see different units and different rounding at the same time; neither affects the other.
- Changing the display unit while a value is being typed keeps the typed text and reads it in the unit shown when the value is confirmed.
- Display unit and rounding choices live on the device. On another device or browser, or after the browser's stored data is cleared, the user starts again from the defaults. Two accounts on the same device keep separate choices.
- If the device cannot store the choices (for example, storage is blocked), they still apply for the current visit and fall back to defaults on reload, with no error.
- Rounding is applied in the weight unit the user is viewing, so a 2.5 step with lbs shown produces values that are round in lbs.
- Rounding ties (exactly halfway) round up.
- With rounding on and %1RM present, a set without a percentage shows its stored weight rounded, and a weight the user types there is rounded before it is saved.
- With rounding on and %1RM present but no 1RM for the exercise, the weight cell shows "1RM missing" as in 001 FR-031 where a percentage is entered; where no percentage is entered, weight stays typeable and is rounded.
- With rounding on and %1RM present, entering a percentage saves the percentage; the stored weight keeps the exact calculated value (one decimal, per 002), and only the displayed weight is rounded.
- Performed weight values (feedbackable) are never rounded; they record what was actually lifted.
- A set note longer than 500 characters, or a failure reason longer than 500 characters, is refused with a field-level message.
- A failure reason is kept, hidden, when the status leaves Attempted, as set notes were in 003 FR-027. Set notes are never hidden.
- Duplicated weeks, days and blocks start with no rounding choice for the new block. Duplicated sets start with empty set notes and failure reasons, just as they start Pending.

## Requirements *(mandatory)*

### Functional Requirements

**Time, distance and power**

- **FR-001**: Users with edit permission MUST be able to add Time, Distance and Power columns to a block, each at most once per block, in editing mode, with the same rename, remove, reorder and feedbackable options as other non-exercise columns.
- **FR-002**: Time values MUST be entered and shown as minutes and seconds (m:ss), with optional hundredths of a second (m:ss.tt), minutes from 0 to 999 and seconds from 0 to 59.99. Hundredths MUST be shown only when the value has a fractional part, always as two digits. A value without a colon MUST be read as a number of seconds.
- **FR-003**: Power values MUST be non-negative whole numbers of watts, shown with a "W" suffix.
- **FR-004**: Distance values MUST be non-negative, entered in the user's displayed distance unit (meters, yards, feet or inches) with up to two decimals.
- **FR-005**: No metric other than time, distance and power MUST be added.

**Units**

- **FR-006**: Weights MUST be stored in kilograms and distances in meters, whatever unit they were entered in. Time MUST be stored exactly, to the hundredth of a second, and power in watts.
- **FR-007**: Users MUST be able to choose a weight display unit (kg or lbs) and a distance display unit (meters, yards, feet or inches), from any program in viewing and editing mode.
- **FR-008**: Any user who can open a program MUST be able to change their display units. Changing them MUST NOT modify any program, record a history entry, or create an editing draft change.
- **FR-009**: A display unit choice MUST belong to the user who made it and apply to every program they open, prescribed and performed values and 1RMs included. It MUST be remembered on the user's device (browser local storage) and MUST NOT be stored in the database or sent to the server.
- **FR-010**: Until a user chooses a unit, weight MUST show in each program's unit system (kg for metric, lbs for imperial), and distance in meters for metric programs and yards for imperial programs.
- **FR-011**: Existing weights MUST be migrated to kilograms so that every value shows, in its program's original unit, exactly as it did before (to two decimals).
- **FR-012**: A value entered and shown again in the same unit MUST read back exactly as entered.

**Status highlighting**

- **FR-013**: The application theme MUST define success green #2EA043 and info blue #0969DA as named colors, each with a text variant for readability: success text is #1A7F37 in the light theme and #2EA043 in the dark theme; info text is #0969DA in the light theme and #4493F8 in the dark theme.
- **FR-014**: A Completed set's status text MUST use the success text variant of the active theme, and its row background MUST be success green #2EA043 at 8% opacity in both themes.
- **FR-015**: An Attempted set's status text MUST use the info text variant of the active theme, and its row background MUST be info blue #0969DA at 8% opacity in both themes.
- **FR-016**: A Pending set MUST keep the default status text color and row background.
- **FR-017**: Highlighting MUST apply in viewing and editing mode, for every user, and MUST update as soon as a status changes.
- **FR-018**: No status beyond Pending, Completed and Attempted MUST be added.

**Notes**

- **FR-019**: The block notes section MUST be labeled "Coach Notes" everywhere it appears. Its behavior is unchanged.
- **FR-020**: Every set MUST have a Notes field, shown as a column in every set table, in every mode and status. It cannot be removed, renamed, moved or retyped, and it is not counted as a block column.
- **FR-021**: Set Notes MUST be editable by the trainee of a coached copy and, as for other feedback (003 FR-025), by the owner or coach and by full-permission recipients. View-and-copy users MUST see them read-only.
- **FR-022**: Set Notes MUST be saved like other feedback (003 FR-026): at once in viewing mode, with the draft in editing mode, and recorded in history. Concurrent coach and trainee edits follow 003 FR-029 (coach first, trainee second).
- **FR-023**: The field formerly called set notes MUST be labeled "Failure reason". It MUST keep the behavior of 003 FR-027 to FR-029 (shown only while Attempted, kept hidden otherwise, 500 characters, coach-first then trainee on conflicts). It MUST be optional: marking a set Attempted MUST NOT require a failure reason.
- **FR-024**: Existing set notes MUST be migrated as failure reasons. New set Notes MUST start empty.
- **FR-025**: Set Notes MUST be limited to 500 characters, with a field-level message when exceeded.

**Weight rounding**

- **FR-026**: For each block with a weight column, every user who can open the program MUST be able to choose a personal weight rounding of None, 1, 1.5, 2, 2.5 or 5, in viewing and editing mode. The default is None.
- **FR-027**: A rounding choice MUST belong to the user who made it and to that block only. It MUST be remembered on the user's device (browser local storage), MUST NOT be stored in the database or sent to the server, and MUST NOT change what other users see.
- **FR-028**: With the user's rounding other than None, in a block with a %1RM column, each weight with a percentage and a 1RM MUST be shown to that user as percentage × 1RM rounded to the nearest multiple of the increment (ties round up), and MUST NOT be typeable by that user.
- **FR-029**: With the user's rounding other than None, in a block without a %1RM column, or in a set with no percentage, a weight that user enters or changes MUST be rounded to the nearest multiple of the increment before it is saved, and stored weights MUST be shown to them rounded.
- **FR-030**: The rounding increment MUST be read in the weight unit the user is viewing.
- **FR-030a**: While a user's rounding is on, the block MUST show a label with the increment and unit next to the rounding selector (for example "Rounded to 2.5 kg"), and every weight cell shown with a value different from its stored value MUST carry a marker; hovering or focusing the marker MUST show the exact stored value in the user's weight unit. Weights already a multiple of the increment, and typed weights saved rounded, carry no marker.
- **FR-031**: Changing the rounding choice MUST NOT change any stored value and MUST NOT record a history entry. Only a weight the user types under rounding (FR-029) is saved rounded, as an ordinary edit recorded in history (R-08).
- **FR-032**: Computed RPE MUST be shown from the weight as that user sees it (rounded when rounding is on). Performed weights MUST NOT be rounded.

### Changes to 001, 002 and 003

- 001 FR-018 / FR-019a: column types gain Time, Distance and Power (FR-001).
- 001 FR-016: block notes are labeled "Coach Notes" (FR-019).
- 001 FR-021 and US4 scenario 8: weights are stored in kg; lbs and kg are a per-user display choice that defaults to the program's unit system (FR-006 to FR-012). The program's unit system becomes the default display unit only.
- 002 FR-024 / FR-025: for a user with rounding on in a block with %1RM, the percentage is always the source and the weight is not typeable by that user (FR-028).
- 002 assumption "calculated weight is rounded to one decimal": still applies when rounding is None, now to the value shown in the viewer's unit; stored computed weights keep full precision so lbs viewers see the same round results as before.
- 003 FR-027 / FR-028: set notes become "Failure reason" (FR-023); a new always-visible set Notes field is added (FR-020 to FR-025).
- 003 Key Entities, Set: gains set Notes alongside the failure reason.

### Key Entities *(include if feature involves data)*

- **Column**: Gains three types: Time (stored to the hundredth of a second), Distance (stored in meters) and Power (stored in watts).
- **Set**: Prescribed and performed values for the new columns; weights stored in kg and distances in meters. Gains set Notes (up to 500 characters). The former set notes become its failure reason.
- **Display preferences** (on the user's device only, never in the database): the user's weight unit, distance unit, and rounding choice per block, kept separately for each account.
- **Theme**: Gains success (#2EA043) and info (#0969DA) colors, plus their text variants (success text #1A7F37 light / #2EA043 dark; info text #0969DA light / #4493F8 dark).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user can add a Time, Distance or Power column and fill a set in under 30 seconds.
- **SC-002**: In 100% of tested conversions, a value shown in another unit and back shows exactly the value entered, and converted values match reference conversions to two decimals.
- **SC-003**: Changing a display unit takes one selection, updates every value on screen within 1 second, adds no history entry, and is still applied after a reload on the same device.
- **SC-004**: Every existing program shows the same weights, in its own unit, before and after the change to metric storage, in 100% of migrated programs.
- **SC-005**: A user can tell Completed, Attempted and Pending sets apart from the row color alone, without reading the status, and status text has a contrast ratio of at least 4.5:1 against its row in both themes.
- **SC-006**: A trainee can write a set note in two clicks or fewer, without entering editing mode; the coach sees it on their next view.
- **SC-007**: With rounding on, 100% of weights shown to that user, and of weights they type, are exact multiples of the increment in their displayed unit, while other users' views are unchanged; 100% of weights shown with a value different from the stored one carry a marker revealing the exact value.
- **SC-008**: Every change to set notes and failure reasons appears in the program's history; no change to display units or rounding does.

## Assumptions

- **Display units and rounding are view-only, so every viewer may change them**, including view-and-copy users; this does not breach R-04, because nothing in the program changes. The only stored effect is a weight that a user with edit permission types while rounding is on, which is an ordinary edit.
- **Storing metric values satisfies R-11.** The program keeps its unit system as the default display unit, and formulas receive kg values directly.
- **Device-only preferences are acceptable.** Choices do not follow the user to another device or browser; this was chosen over database storage.
- Rounding is chosen per block, because the plates and implements used differ between exercises.
- Time has no unit choice: it is always minutes and seconds. Power is always watts.
- Failure reason and set Notes are both feedbackable fields in the sense of R-04, like set status.
- Rounding applies only to prescribed weights; it does not apply to %1RM, 1RMs, distances or performed values.
- The 8% background is the base status color (#2EA043 or #0969DA) at 8% opacity laid over the normal row background, in light and dark themes alike.
- Non-goals: no additional metrics (pace, speed, heart rate, calories) and no additional statuses.

---

**Superseded in part by 005 (programs UX redesign):** status colors and row tint (FR-013 to FR-016) are replaced by the Mint / Amber / neutral status pills (005 FR-029); the "Rounded to …" label (FR-030a) is replaced by the rounding pill (005 FR-020). Metrics, notes and rounding behavior are otherwise unchanged.
