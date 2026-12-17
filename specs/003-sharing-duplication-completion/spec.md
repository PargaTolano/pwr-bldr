# Feature Specification: Program Sharing, List Tabs, Duplication and Set Completion

**Feature Branch**: `003-sharing-duplication-completion`

**Created**: 2026-12-16

**Status**: Draft

## Clarifications

### Session 2026-12-16

- Q: Which programs belong in the Coached tab? → A: The coached copies where the user is the coach. The trainee sees their copy under Shared.
- Q: Can an owner revoke a share in this iteration? → A: Yes, at every level. Revoking a trainee share ends coaching: the trainee becomes owner of the copy with full permissions and the coach loses access (R-09).
- Q: Which program fields can a trainee change on a coached copy? → A: Set status and set notes always. The coach can also mark block columns (for example Reps or Weight) as feedbackable, and the trainee can then record performed values in those columns.
- Q: If a coach is editing a program while the trainee records feedback, what happens when the coach saves? → A: Merge. The save goes through and keeps the feedback on every set the coach did not delete; on the same set's field, the trainee's value wins (R-18).
- Q: When a program is re-shared with the same user and the old or new level is trainee, what happens? → A: Changing to trainee replaces any share of the original and creates a coached copy. Changing away from trainee shares the original, and existing coached copies stay until revoked. Trainee again creates a further coached copy.

**Input**: User description: "Program sharing between users with the three permission levels of the constitution, through a Share button on owned programs in read mode (not edit mode); shared programs appear in the recipient's program list. The program list gets predefined filter tabs: all, owned, shared and coached programs. Weeks, training days and blocks can be duplicated in editing mode with owner permissions. Every set gets a required, non-removable status column at the leftmost position of its table (Pending, Completed, Attempted), settable by the trainee, and by the coach or owner in view or edit mode; an Attempted set can carry its own set notes. Non-goals: hub publishing; any program list filter beyond the four tabs."

This feature builds on [001-program-builder-core](../001-program-builder-core/spec.md) and [002-sets-sorting-custom-exercises](../002-sets-sorting-custom-exercises/spec.md). Requirements from 001 and 002 stay in force unless listed under "Changes to 001 and 002".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Share a program with another user (Priority: P1)

An owner opens one of their programs in viewing mode and clicks **Share**. They enter the email of another user's account and choose one of three permission levels:

- **Full permissions**: the recipient can view and edit the same program, exactly as the owner can, except sharing it.
- **View and copy only**: the recipient can view the program and copy it into their own list. The copy is theirs, with full permissions, and is independent of the original.
- **Trainee permissions**: the owner coaches the recipient on this program. A separate, independent copy is created and owned by the owner, who is its coach. The recipient is its trainee and can only record set status, set notes and performed values in the columns the coach marked feedbackable (User Story 4). Later changes to the original never reach the copy, and changes to the copy never reach the original (R-02).

The recipient then finds the program in their program list.

**Why this priority**: Sharing is the first interaction between users and the base for the coached tab and for trainee set completion.

**Independent Test**: User A shares a program with user B at each level in turn. Each time, B logs in, opens the program from the list and confirms B can do exactly what that level allows and nothing more.

**Acceptance Scenarios**:

1. **Given** an owner viewing their program in viewing mode, **When** the page loads, **Then** a Share button is shown. **Given** the same program in editing mode, **Then** no Share button is shown.
2. **Given** a user viewing a program they do not own, **When** the page loads, **Then** no Share button is shown, whatever their permission level.
3. **Given** the Share dialog, **When** the owner enters the email of an existing active account and picks a level, **Then** the share is created and the dialog confirms it. The dialog also lists the program's current shares (recipient email and level).
4. **Given** the Share dialog, **When** the owner enters an email that matches no active account, their own email, or nothing, **Then** the share is refused with a field-level message and nothing is created.
5. **Given** a program shared with full permissions, **When** the recipient opens it, **Then** they can enter editing mode, change anything and save, and the owner sees the saved changes.
6. **Given** a program shared as view and copy only, **When** the recipient opens it, **Then** it is read-only, and a **Copy to my programs** action creates a new program owned by the recipient. The recipient can edit the copy freely, and changes to either program never reach the other.
7. **Given** a program shared with trainee permissions, **When** the share is confirmed, **Then** a new copy appears in the owner's list as coached, with the recipient named as trainee. The recipient sees that copy in their list with the owner named as coach. The owner's original is unchanged.
8. **Given** a coached copy, **When** the trainee opens it, **Then** they cannot enter editing mode or change structure, columns, exercises or set values. They can only set set status, set notes and performed values in feedbackable columns.
9. **Given** a program already shared with a user at full or view and copy only, **When** the owner shares it again with that user at the other of those levels, **Then** the newest level replaces the previous one (R-16). **When** they share it again at trainee level, **Then** the share of the original is revoked and a coached copy is created.
10. **Given** a user who is trainee on a coached copy of a program, **When** the owner shares the original with them at full or view and copy only, **Then** they get that share of the original, and the coached copy stays unchanged. **When** the owner shares it at trainee level again, **Then** a further coached copy is created.
11. **Given** a program shared with full permissions or view and copy only, **When** the owner revokes that share from the program's share list, **Then** the program disappears from the recipient's list and the recipient can no longer open it. A copy the recipient already made stays theirs.
12. **Given** a coached copy, **When** the coach revokes the trainee's share and confirms, **Then** coaching ends: in one step the trainee becomes the owner of that copy with full permissions, and it leaves the coach's list. The copy keeps its full history, and the trainee now finds it under Owned.
13. **Given** a shared program that contains exercises the owner created, **When** the recipient opens it, **Then** they can see those exercises' details and images in that program. The exercises still do not appear in the recipient's own exercise search.

---

### User Story 2 - Program list tabs (Priority: P2)

The program list shows four tabs above the list: **All**, **Owned**, **Shared** and **Coached**. Each tab shows a predefined subset of the user's programs. The list columns (name, trainee, coach, last update) stay the same, and now show real trainee and coach names where they apply.

**Why this priority**: Once programs come from several sources, the list needs to separate them. It depends on User Story 1.

**Independent Test**: Give a user one program of their own, one program shared with them and one coached copy. Open each tab and confirm it shows exactly the expected programs.

**Acceptance Scenarios**:

1. **Given** the program list, **When** it opens, **Then** the All tab is selected and shows every program the user can open: owned, shared with them and coached, most recently updated first.
2. **Given** the Owned tab, **When** selected, **Then** it shows only programs the user owns that are not coached copies.
3. **Given** the Shared tab, **When** selected, **Then** it shows only programs other users shared with the user, at any level, including coached copies on which the user is the trainee.
4. **Given** the Coached tab, **When** selected, **Then** it shows only the coached copies the user owns as coach, each naming its trainee.
5. **Given** a tab with no programs, **When** selected, **Then** an empty-state message specific to that tab is shown.
6. **Given** the list, **When** the user looks for other filters, **Then** none exist besides the four tabs.

---

### User Story 3 - Duplicate weeks, days and blocks (Priority: P3)

In editing mode, a user with edit permission duplicates a week, a training or rest day, or a block with one click. The copy appears directly after the original with the same content and can be edited independently.

**Why this priority**: It saves time when writing programs and is independent of sharing.

**Independent Test**: In editing mode, duplicate a week that has two days and three blocks, change a value in the copy, save, and confirm the original is unchanged and the copy holds the change.

**Acceptance Scenarios**:

1. **Given** editing mode, **When** the user duplicates a week, **Then** a copy with all its days, blocks, columns, exercises and sets appears directly after it, and the following weeks are renumbered.
2. **Given** editing mode, **When** the user duplicates a day, **Then** a copy of the same type with all its blocks appears directly after it in the same week.
3. **Given** editing mode, **When** the user duplicates a block, **Then** a copy with its title, description, notes, columns, exercises and sets appears directly after it in the same day.
4. **Given** a duplicated item, **When** it is created, **Then** every set in it has status Pending, empty set notes and empty performed values, while its prescribed values (reps, weight, percentage, RPE, RIR) and their typed or calculated markings are copied.
5. **Given** duplication, **When** the user clicks Save, **Then** the duplication is part of that save and recorded in history. **When** they click Discard, **Then** it is dropped.
6. **Given** viewing mode, or a user without edit permission (view and copy only, or trainee), **When** the program is shown, **Then** no duplicate buttons are shown.

---

### User Story 4 - Set completion status and set notes (Priority: P2)

Every set table gets a fixed **Status** column at its leftmost position. Each set's status is one of **Pending**, **Completed** or **Attempted**. Pending is the default. The trainee picks a status for each set as they train. When a set is Attempted, a **Set notes** field becomes available for that set only, for example "failed the last rep" or "cut short, back pain". The owner or coach can set status and set notes too, in viewing mode as well as in editing mode.

**Why this priority**: This is how training is actually followed and reported back to the coach. It works on a user's own programs as well as on coached copies.

**Independent Test**: As a trainee, mark one set Completed and one set Attempted with a note. As the coach, open the coached copy and confirm both statuses and the note are shown. Change one status in viewing mode and confirm the trainee sees it.

**Acceptance Scenarios**:

1. **Given** any set table, **When** it is shown in any mode, **Then** the first column is Status, and it cannot be removed, renamed, moved or retyped.
2. **Given** a new set, a set added before this feature existed, or a duplicated set, **When** it is shown, **Then** its status is Pending.
3. **Given** a trainee on a coached copy in viewing mode, **When** they pick a status for a set, **Then** it is saved without entering editing mode and recorded in history.
4. **Given** the owner (or the coach on a coached copy) in viewing mode, **When** they pick a status, **Then** it is saved the same way. **Given** editing mode, **Then** the status change is part of the draft and saved with Save.
5. **Given** a set set to Attempted, **When** it is shown, **Then** a set notes field is available for that set and can be filled and saved. **Given** a set that is Pending or Completed, **Then** no set notes field is offered.
6. **Given** an Attempted set with notes, **When** its status changes to Pending or Completed, **Then** its notes are hidden but kept, and they show again if the set returns to Attempted.
7. **Given** a user with view and copy only, **When** they view the program, **Then** statuses and set notes are shown read-only.
8. **Given** a user with full permissions, **When** they view or edit the program, **Then** they can set status and set notes like the owner.
9. **Given** editing mode, **When** the owner or coach edits a block column, **Then** they can mark it feedbackable or not. The Status column is always feedbackable and has no such option.
10. **Given** a coached copy with a feedbackable Reps column, **When** the trainee views a set, **Then** next to the prescribed reps they can enter the reps they performed, saved without entering editing mode. The prescribed value stays unchanged.
11. **Given** a column that is not feedbackable, **When** the trainee views a set, **Then** its cells are read-only to them.

---

### Edge Cases

- A share to an email that belongs to a logically deleted account is refused like an unknown email.
- The owner logically deletes a shared program: it disappears from every recipient's list. Coached copies are independent programs and are not affected.
- A recipient with full permissions edits the program while the owner is also editing it: the later save is checked against the version both started from, under the existing save rules. A conflicting save is refused with a message asking the user to reload. Feedback saved outside editing mode never causes this (FR-029a).
- The coach saves an editing draft after the trainee recorded feedback during it: the save goes through and the trainee's feedback is kept (FR-029a). The coach sees the merged result after saving.
- A coach and trainee change the same set's status or notes at the same moment: the coach's change is applied first and the trainee's second, so the trainee's value is final, and both are recorded in history in that order (R-18).
- Sharing a coached copy: its owner (the coach) may share it like any owned program. A trainee-permission share of a coached copy creates a new coached copy from it.
- Duplicating a day in weekday labeling: the copy takes the next free weekday after the original in that week. If none is free (the original is Sunday or the week already has 7 days), duplication is blocked with a message saying the week is full.
- Duplicating a block on a rest day is not possible, because rest days have no blocks.
- Duplicating an item that contains a not-yet-saved exercise or set: the copy includes the draft content as it currently stands.
- Program 1RMs belong to the program, not to weeks, days or blocks, so duplication does not change them.
- Copying a view-and-copy program: the copy starts with every set Pending, empty set notes and empty performed values, and its history starts fresh with the copier as owner.
- The coach revokes the trainee share while the trainee has the copy open: the trainee's next action shows the program now as theirs, with full permissions. The coach's open page shows that access is gone.
- The coach revokes a trainee share while they have unsaved edits on that copy: the confirmation warns that the unsaved edits will be lost.
- An owner revokes a full-permission share while the recipient has unsaved edits: the recipient's save is refused with a message that access was removed.
- The coach turns off feedbackable on a column that already holds performed values: the values are kept but hidden and read-only, and show again if the column is marked feedbackable again.
- The coach deletes a feedbackable column: its performed values are removed with it, and history keeps the earlier state.
- After coaching ends, the original program the copy was made from is unaffected.

## Requirements *(mandatory)*

### Functional Requirements

**Sharing**

- **FR-001**: Owners MUST be able to share a program with another active user, identified by account email, at exactly one of three levels: full permissions, view and copy only, or trainee permissions (R-06).
- **FR-002**: The Share action MUST be shown only to the program's owner and only in viewing mode, never in editing mode.
- **FR-003**: A share MUST be refused, with a field-level message, when the email is empty, matches no active account, or is the owner's own.
- **FR-004**: Sharing a program again with the same user MUST replace the previous level of that program's share with the new one (R-16). A coached copy is a separate program, so its trainee share is never replaced by a share of the original:
  - Changing a full or view-and-copy share to trainee MUST revoke that share of the original and create a new coached copy.
  - Sharing the original at full or view and copy only with a user who is trainee on coached copies made from it MUST create or replace the share of the original. The coached copies MUST stay unchanged until revoked.
  - Sharing at trainee level again with the same user MUST create a further coached copy. Earlier coached copies stay unchanged.
- **FR-005**: Full permissions MUST give the recipient the same view and edit rights as the owner over that program, including duplication, set status and set notes. They MUST NOT include sharing the program or deleting it.
- **FR-006**: View and copy only MUST give the recipient read-only access plus a Copy to my programs action. The copy MUST be a new program owned by the recipient with full permissions, independent of the original.
- **FR-007**: A trainee-permission share MUST create an independent copy owned by the sharing owner, linked to the recipient as trainee and to the owner as coach, and referencing the program it was copied from (R-02, R-15). Changes MUST never propagate between the original and the copy.
- **FR-008**: On a coached copy, the trainee MUST be able to change only set status, set notes and performed values in feedbackable columns. They MUST NOT be able to enter editing mode or change structure, columns (including which are feedbackable), exercises, prescribed set values, 1RMs, block notes or sharing (R-04).
- **FR-008a**: In editing mode, users with edit permission MUST be able to mark each block column (reps, weight, percentage, RPE, RIR) as feedbackable or not. Columns start not feedbackable. The flag is part of the program's content: it is copied with the program and by duplication, and changes to it are recorded in history.
- **FR-008b**: In a feedbackable column, each set MUST hold a performed value next to its prescribed value. Performed values MUST follow the column's type and range rules, MUST start empty, and MUST NOT change the prescribed value.
- **FR-009**: The coach MUST be able to see the coached copy with the trainee's set statuses and set notes (R-05), and MUST keep full permissions over it as its owner (R-03).
- **FR-010**: Shared and coached programs MUST appear in the recipient's program list.
- **FR-011**: Recipients MUST be able to view, in a program shared with them, the details and images of user-created exercises it contains. Those exercises MUST stay out of the recipient's exercise search and picker.
- **FR-012**: Every attempt to act beyond the user's level, through the interface or directly, MUST be refused.
- **FR-013**: Owners MUST be able to see a program's current shares and revoke any of them, after a confirmation. Revoking a full or view-and-copy share MUST remove the recipient's access at once. Copies the recipient already made MUST stay theirs.
- **FR-013a**: Revoking the trainee share of a coached copy MUST end coaching. In one all-or-nothing step, the trainee MUST become the copy's owner with full permissions, the coaching link MUST end, and the former coach MUST lose all access to the copy (R-09). The transfer MUST be recorded in the copy's history, and earlier history MUST be kept.
- **FR-013b**: A revoked share MUST NOT be restorable except by sharing again, which creates a new share (and, at trainee level, a new coached copy from the program being shared).

**Program list**

- **FR-014**: The program list MUST offer exactly four tabs: All, Owned, Shared and Coached, with All selected by default. No other filter is added.
- **FR-015**: All MUST list every program the user can open. Owned MUST list programs the user owns that are not coached copies. Shared MUST list programs shared with the user at any level, including coached copies where the user is trainee. Coached MUST list the coached copies the user owns as coach. After coaching ends, the former trainee's copy MUST appear under their Owned tab.
- **FR-016**: Every tab MUST keep the existing columns (name, trainee, coach, last update) and order (most recently updated first). Trainee and coach MUST show the linked user's email where a coaching link exists, and "—" otherwise.
- **FR-017**: Each tab MUST show its own empty-state message when it has no programs.

**Duplication**

- **FR-018**: In editing mode, users with edit permission MUST be able to duplicate a week, a day or a block. The copy MUST be placed directly after the original, under the same parent.
- **FR-019**: A copy MUST include all nested content (days, blocks, title, description, block notes, columns, exercises, sets, prescribed values and their typed or calculated markings). Every copied set MUST start Pending with empty set notes and empty performed values; feedbackable flags are copied.
- **FR-020**: Duplication MUST be part of the editing draft: applied on Save and recorded in that save's history entry, dropped on Discard.
- **FR-021**: In weekday labeling, a duplicated day MUST take the next free weekday after the original in its week. Duplication MUST be blocked with a message when no later weekday is free.
- **FR-022**: Duplicate controls MUST NOT be shown in viewing mode or to users without edit permission.

**Set status and set notes**

- **FR-023**: Every set MUST have a status: Pending, Completed or Attempted. New, migrated, duplicated and copied sets MUST start Pending.
- **FR-024**: Every set table MUST show Status as its first column in every mode. The column MUST NOT be removable, renamable, movable or retypable.
- **FR-025**: Set status, set notes and performed values MUST be editable by the trainee of a coached copy, by the owner or coach, and by full-permission recipients, in viewing mode as well as editing mode. View-and-copy recipients MUST see it read-only.
- **FR-026**: In viewing mode, a change to a status, set notes or a performed value MUST be saved as soon as it is made, and recorded as a history entry (R-08). In editing mode, it MUST be part of the draft and saved with Save.
- **FR-027**: A set notes field MUST be offered only while the set is Attempted, and MUST belong to that set only. Notes MUST be kept, hidden, when the status changes away from Attempted, and shown again if it returns.
- **FR-028**: Set notes MUST be limited to 500 characters, with a field-level message when exceeded.
- **FR-029**: Concurrent coach and trainee changes to the same set's status, notes or performed value MUST be applied coach first, trainee second, and recorded as two history entries in that order (R-18).
- **FR-029a**: Feedback saved outside editing mode (status, set notes, performed values) MUST NOT make an open editing draft conflict. When that draft is saved, the save MUST go through and keep the feedback recorded since the draft started on every set that still exists. Where the draft also changed the same set's field, the feedback recorded outside the draft MUST be the final value (R-18). Feedback on sets the draft deleted is dropped with the set, and history keeps it.
- **FR-029b**: Any other change saved since the draft started (structure, columns, prescribed values, notes, 1RMs, sharing-driven ownership change) MUST still make the draft's save conflict, as before.

### Changes to 001 and 002

- 001 FR-009: the Trainee and Coach columns are no longer always empty. They show the coaching link where one exists (FR-016).
- 001 FR-018: the column dialog gains a feedbackable option (FR-008a).
- 001 FR-017a: set status, set notes and performed values are the only edits saved outside editing mode (FR-026). All other changes still wait for Save.
- 002 "Only duplication of sets is added": weeks, days and blocks can now be duplicated too (FR-018 to FR-022).
- 002 FR-018: user-created exercises become visible, inside a shared program only, to the users it is shared with (FR-011).

### Key Entities *(include if feature involves data)*

- **Share**: Links a program, the owner who shared it and a recipient user, with exactly one level: full permissions, view and copy only, or trainee permissions. At most one active share per program and recipient. Re-sharing replaces the level, and a share can be revoked; revoked shares are kept as records, not physically removed (R-10).
- **Coaching link**: Links a coached copy to its coach (the copy's owner) and its trainee, and references the program the copy was made from (R-15). It is either active or ended. Ending it transfers ownership of the copy to the trainee.
- **Program**: Gains an optional reference to the program it was copied from (for coached copies and view-and-copy copies).
- **Column**: Gains a feedbackable flag (default off).
- **Set**: Gains a status (Pending, Completed or Attempted, default Pending), optional set notes (up to 500 characters), and a performed value for each feedbackable column (empty by default).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An owner can share a program with another user in under 30 seconds from opening it.
- **SC-002**: In 100% of tested cases, each permission level allows exactly its permitted actions and refuses every other action, both in the interface and on direct requests.
- **SC-003**: A shared program appears in the recipient's list the next time the recipient opens or refreshes the list.
- **SC-004**: Each of the four tabs shows exactly the programs it defines, with no program missing or misplaced.
- **SC-005**: Duplicating a week, day or block takes one click, and the copy is visible within 1 second.
- **SC-006**: A trainee can mark a set's status in two clicks or fewer, without entering editing mode.
- **SC-007**: 100% of status, set notes and performed value changes appear in the program's history and are visible to the coach on the next view.
- **SC-008**: Changes to an original never appear in its coached or copied programs, and changes to those never appear in the original, in 100% of tested cases.
- **SC-009**: Ending coaching transfers the copy and removes the coach's access in one step: in 100% of tested cases there is never a moment where both or neither of them owns it.

## Assumptions

- **Trainee-permission sharing is coaching assignment.** Per R-02 and R-06, sharing at trainee level creates the coach-owned copy and the coaching link. No separate "assign" action is added.
- **Feedbackable fields (R-04).** Set status and set notes are always feedbackable. The coach marks other fields feedbackable per block column (FR-008a), and the trainee records performed values in them. Block notes, exercises and prescribed values are never feedbackable.
- **Status exists on every program**, not only on coached copies, so owners can track their own training.
- Recipients are found by exact account email. No user search or directory is added.
- Only owners can share. Full-permission recipients cannot re-share or delete.
- Shares and revocations take effect immediately. There are no invitations, acceptance steps or notifications.
- Coaching ends only by revoking the trainee share (FR-013a). Account deletion is not a feature yet, so R-09's "coach account deleted" case and R-13's notice bar are not exercised here. Published programs are not affected, because the hub does not exist yet.
- The trainee cannot end coaching from their side in this iteration.
- Trainee notes beyond set notes (program or block notes written by the trainee) are out of scope.
- Hub publishing and any filter beyond the four tabs are out of scope (non-goals).
- Duplicating exercises (as opposed to sets, blocks, days and weeks) stays out of scope.
- The 500-character set notes limit is a reasonable default for short per-set feedback.
