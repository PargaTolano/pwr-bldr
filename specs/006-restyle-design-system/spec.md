# Feature Specification: Restyle All Screens to the Design System

**Feature Branch**: `006-restyle-design-system`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "Restyle all screens to the constitution's Design System and the
design frames"

## Design Reference

The constitution's **Design System** section and the design file `pwr-bldr-ux.figcraft` (project
root) define how everything looks. This spec does not restate their values: it says which screens
must match them and how matching is judged.

> **Note (2026-12-20)**: Constitution v1.4.0 replaces the top bar with a sidenav, which feature
> 007 builds. Where this spec or its frames show the top bar and its Log out button, the
> constitution overrides them.

Frames are named below as they appear in the design file. "Desktop" means 1440 px wide, "mobile"
means 390 px wide.

| Screen or surface | Frames |
|---|---|
| Shared components | page "00 · Design System", Status picker — states |
| Program list | Program list, Program list · Mobile |
| Program editing | Program editor, Program editor · Mobile, Exercise — no exercise chosen |
| Trainee view | Program Trainee View Mode, and its Mobile frame |
| View and copy | Program View and Copy Mode, and its Mobile frame |
| Dialogs | Choose exercise, Exercise details, Create exercise, New program (3 frames) |

**Not drawn**: sign in, sign up, sign in again, share, add block, add day, column add and edit,
confirmations, leaving with unsaved changes, pop-up messages, empty, loading and error states, and
the deleted-trainee notice.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One consistent look everywhere (Priority: P1)

A coach or lifter sees the same buttons, fields, pills, menus, cards, icons, colours and type on
every screen, and they are the ones in the design file.

**Why this priority**: Every other screen is built from these parts. Fixing them once removes most
of the difference and stops screens from drifting apart again.

**Independent Test**: Put each shared component next to its drawn version, in every drawn state.

**Acceptance Scenarios**:

1. **Given** any screen, **When** the user looks at a button, field, pill, menu, card or icon,
   **Then** it has the drawn size, colours, corner radius, border and type style.
2. **Given** a control that has drawn states (hover, focus, error, empty, read only, selected),
   **When** it enters that state, **Then** it looks as drawn.
3. **Given** the same kind of control on two screens, **When** they are compared, **Then** they
   look identical.

---

### User Story 2 - The program screen matches its frames (Priority: P2)

A user reads and edits a program on a screen laid out as drawn: header, 1RM panel, nested week,
day, block and exercise cards, set tables, notes and the status and column menus.

**Why this priority**: It is where users spend their time and where the difference is largest.

**Independent Test**: Open one program as its owner while editing, as a trainee and as a view and
copy user, and compare each with its desktop and mobile frames.

**Acceptance Scenarios**:

1. **Given** an owner editing a program at desktop width, **When** the screen is compared with
   "Program editor", **Then** order, alignment, spacing and controls match.
2. **Given** a trainee or a view and copy user, **When** they open the program, **Then** the screen
   matches their frame and offers exactly the actions drawn and already permitted to them.
3. **Given** mobile width, **When** the program is open, **Then** it matches the mobile frame and
   only set tables scroll sideways, inside their own card.
4. **Given** an exercise with nothing chosen, **When** it is shown, **Then** it matches
   "Exercise — no exercise chosen".

---

### User Story 3 - The program list matches its frames (Priority: P3)

A user finds programs on a list with the drawn header, filter, search, table and mobile rows.

**Why this priority**: It is the entry screen, and it is small and self-contained.

**Independent Test**: Sign in with owned, coached and shared programs and compare both widths.

**Acceptance Scenarios**:

1. **Given** desktop width, **When** the list is open, **Then** it matches "Program list",
   including column widths, row height, role pills, people marks and row actions.
2. **Given** mobile width, **When** the list is open, **Then** rows are the drawn stacked cards.

---

### User Story 4 - Dialogs match their frames (Priority: P4)

Choosing, viewing and creating exercises and creating a program happen in dialogs laid out as
drawn.

**Why this priority**: Dialogs are used often but briefly, and already share much of the look once
story 1 is done.

**Independent Test**: Open each drawn dialog and compare it with its frame.

**Acceptance Scenarios**:

1. **Given** any drawn dialog, **When** it opens at desktop width, **Then** width, header, body,
   footer and controls match its frame.
2. **Given** mobile width, **When** a dialog opens, **Then** it fits the screen, its content
   scrolls, and its actions stay reachable.

---

### User Story 5 - Screens without frames fit in (Priority: P5)

Sign in, sign up and every surface with no frame look like part of the same product.

**Why this priority**: They are seen rarely, but a mismatch is obvious.

**Independent Test**: Visit each "not drawn" surface and check it uses only the shared components,
colours and type styles.

**Acceptance Scenarios**:

1. **Given** a surface with no frame, **When** it is shown, **Then** it uses only shared
   components and Design System values, and dialogs follow the drawn dialog layout.

### Edge Cases

- Very long program, block, exercise and lift names and email addresses are cut off or wrap as
  drawn, never pushing actions off screen, and the full text stays available.
- Widths between 390 and 1440 px, and above 1440 px, have no frame: nothing overlaps, nothing is
  cut off and the page does not scroll sideways.
- The R-13 deleted-trainee notice stays visible at the top of the screen.
- A frame omits something the product already shows or does: it is kept, built from shared
  components (see FR-009).
- A frame shows sample text or data: only the structure and styling are copied.
- On touch devices a small drawn control still has a 44×44 px hit area without overlapping the
  next one's.

## Requirements *(mandatory)*

### Functional Requirements

**Foundations**

- **FR-001**: Every screen MUST take its colours, type styles, spacing, radii, borders, shadows and
  icons from the constitution's Design System, with no local variations.
- **FR-002**: Each component listed in the Design System MUST exist once, match its drawn version
  in every drawn state, and be used everywhere that kind of control appears.
- **FR-003**: Where this feature and an earlier spec or design note differ on presentation or
  interaction, this feature and the design file apply.

**Screens**

- **FR-004**: The program list MUST match its desktop and mobile frames.
- **FR-005**: The program screen MUST match the frames for editing, trainee and view and copy use
  at both widths, including the status menu, the column menu and the empty exercise.
- **FR-006**: The drawn dialogs MUST match their frames.
- **FR-007**: Surfaces with no frame MUST be composed from the shared components and Design System
  values.
- **FR-008**: Visible wording that a frame shows as a label, heading, hint or placeholder MUST be
  used as drawn.

**Limits**

- **FR-009**: No existing function, permission, validation, information or domain rule may be
  removed or weakened. Something the frames omit MUST stay, styled like the rest.
- **FR-010**: Nothing that needs new stored information or new behaviour may be added. The "Tip"
  box in the exercise details frame MUST NOT be built, because exercises have no tips.
- **FR-011**: Every control MUST remain keyboard usable, show a visible focus state, have an
  accessible name and, on touch devices, a hit area of at least 44×44 px.

**Proof**

- **FR-012**: Each frame listed in Design Reference MUST be compared side by side with the running
  app showing equivalent data, and every difference MUST be fixed or recorded as an accepted
  exception with its reason.
- **FR-013**: The "not drawn" surfaces MUST each be checked on screen at both widths.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All listed frames are compared, with zero differences that are neither fixed nor
  recorded as accepted exceptions.
- **SC-002**: In those comparisons, element sizes and spacing are within 2 px of the frame, and
  every colour and type style is exactly the specified one.
- **SC-003**: No screen uses a colour or type style outside the Design System.
- **SC-004**: Every task a user could complete before the restyle can still be completed after it.
- **SC-005**: No page scrolls sideways at any width from 390 px up.
- **SC-006**: The person who owns the design reviews the side-by-side comparisons and accepts
  every listed screen.

## Assumptions

- The app keeps its single dark theme.
- The two contrast shortfalls listed in the constitution are accepted exceptions until the design
  file changes.
- Between the two drawn widths, the layout switches at a point chosen during planning.
- Frames show the intended result; where a frame and a shared component differ, the constitution's
  order of authority applies.
- The duplicate program name failure found while testing feature 005 is a separate fix and is not
  part of this feature.
- Features 001 to 005 are in place; this feature builds on the current working copy.
