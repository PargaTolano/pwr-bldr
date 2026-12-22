# Feature Specification: Progress Dashboard, Trainee List and App-Wide Sidenav

**Feature Branch**: `007-trainee-progress-dashboard`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "read from trainee-dashboard-analytics.md" (progress analytics per
exercise for lifters and their coaches, a trainee list for coaches, and a sidenav on every
authenticated screen)

## Design Reference

The constitution's **Design System** section and the design file `pwr-bldr-ux.figcraft` define how
the new screens look. This spec does not restate their values. It says which screens must match
which frames, and how a match is judged.

"Desktop" means 1440 px wide and "mobile" means 390 px wide.

| Screen | Frames | Page |
|---|---|---|
| Progress dashboard | Trainee Dashboard, Trainee Dashboard · Mobile, Trainee Dashboard · States | Trainee Dashboard |
| Trainee list | Trainee list, Trainee list · Mobile | Trainees |
| Coach's view of a trainee | Trainee dashboard · Coach view, Trainee dashboard · Coach view · Mobile | Trainees |
| Sidenav and drawer | Sidenav — states, Nav drawer · Mobile | Programs |

**Drawn but not built**: the workspace switcher in the sidenav. The links move up into its place.
This is an accepted difference in the visual check. The "Trainee list · Empty" frame is not built
either: a user with no trainees is not a coach and never sees the list.

**Built beyond the drawing**: the breakdown table lists every period in the window. The frames
draw only 5 rows, so the extra rows are an accepted difference in the visual check.

**Not drawn**: loading and error states of the new screens, and the sidenav on the existing program
screens. They are composed only from Design System components and tokens.

## Clarifications

### Session 2026-12-22

- Q: Who sees the empty trainee list, when a coach is someone with at least one trainee and everyone
  else is redirected? → A: Nobody. The empty list is dropped and the redirect to the program list
  stays.

### Session 2026-12-20

- Q: In the header "completed sets out of total performed and planned sets", which sets are in the
  total? → A: Sets marked Completed or Attempted in the time window, as drawn ("443 of 483 sets
  completed"). Pending sets have no date, so they are never in a window (taken from the frames).
- Q: Which day does a week start on? → A: Monday, as drawn ("WEEK OF DEC 7" is a Monday).
- Q: For a 12-week window, should the "Week by week" table list all 12 weeks, when the design
  draws only 5 rows? → A: List every period in the window, newest first. The rows beyond the 5
  drawn are an accepted difference.
- Q: Should "trained this week" on the trainee list mean the calendar week from Monday to today,
  or the last 7 days? → A: The calendar week: a performed set from this Monday through today.
- Q: Should the Est. 1RM summary card show the best estimated 1RM in the window, or the one from
  the most recent period with data? → A: The best value in the window. Its change runs from the
  first period with data to the last.
- Q: Should the "% done" on the trainee list count the last 28 days up to today, or the current
  calendar week plus the 3 full weeks before it? → A: The last 28 days, including today.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See my own progress on one exercise (Priority: P1)

A lifter opens "Progress" in the sidenav, picks an exercise and a time window, and sees how their
estimated 1RM, volume, completion rate and effort changed. They see this in a summary, charts and a
table of periods.

**Why this priority**: This is the reason for the feature. It works for any user who has logged
sets, coach or not, and the coach views reuse it.

**Independent Test**: Seed one user with Completed and Attempted sets on one exercise across
several programs and weeks. Open Progress and check every number against hand calculations.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** they select "Progress" in the sidenav, **Then** their
   dashboard opens and the Progress link is highlighted.
2. **Given** sets of the same exercise in two of the user's programs, **When** that exercise is
   selected, **Then** the results combine the sets from both programs.
3. **Given** the exercise picker, **When** it is opened, **Then** it lists only exercises with at
   least one Completed or Attempted set the user is allowed to see.
4. **Given** a Completed set with an empty performed weight and a planned weight of 100 kg,
   **When** analytics are calculated, **Then** that set counts as 100 kg.
5. **Given** an Attempted set with an empty performed weight, **When** analytics are calculated,
   **Then** that set has no weight and is left out of weight-based results.
6. **Given** Pending sets, **When** analytics are calculated, **Then** they are ignored.
7. **Given** the dashboard, **When** the user looks for a way to edit a set or program, **Then**
   there is none. The dashboard is read only.

---

### User Story 2 - Filter the dashboard (Priority: P1)

The user chooses one exercise, daily, weekly or monthly periods, and a time window. They set the
window with From and To dates or with a quick range. They can also switch weight and distance
units.

**Why this priority**: Without filters the dashboard cannot answer any real question. It ships
together with story 1.

**Independent Test**: Change each filter and check that the header, cards, charts and table all
update to match.

**Acceptance Scenarios**:

1. **Given** the dashboard, **When** a quick range (4W, 12W, 6M, 1Y or All) is selected, **Then**
   From and To are set to that range ending today, and all results update.
2. **Given** From and To, **When** From is not before To, **Then** "From must be before To" is shown
   on the field and results are not recalculated.
3. **Given** a period choice of daily, weekly or monthly, **When** it changes, **Then** charts and
   table group by that period, with weeks starting on Monday.
4. **Given** a weight unit of lbs, **When** the user switches to kg, **Then** every weight is shown
   in kg and nothing stored changes.

---

### User Story 3 - Read the summary and charts (Priority: P1)

The header and summary cards give the headline numbers. Charts show estimated 1RM over time, a
chosen metric per period, Completed against Attempted sets, and performed against prescribed RPE.

**Why this priority**: The numbers are what the user came for. Each chart answers a different
question about the same data.

**Independent Test**: Use a fixed seeded data set and a fixed date. Check each card value, change
value and chart point against hand calculations.

**Acceptance Scenarios**:

1. **Given** a window, **When** the header is shown, **Then** it reads the number of sessions, the
   Completed sets out of all Completed and Attempted sets, and the date range.
2. **Given** a window, **When** the cards are shown, **Then** they show estimated 1RM with its change
   inside the window, and volume load and sets completed with their change against the previous
   window of the same length. Average RPE is shown with its difference from prescribed RPE.
3. **Given** the estimated 1RM chart, **When** it is shown, **Then** each period plots its best set
   and the best value in the window is highlighted.
4. **Given** an exercise with weight and reps but no distance, time or power columns, **When** the
   metric menu opens, **Then** it offers only volume load, top set weight and total reps.
5. **Given** a bar in the metric chart, **When** the user hovers or focuses it, **Then** it shows the
   period, the value, the change against the previous period and the number of sets.
6. **Given** a period with no training, **When** charts are shown, **Then** that period is empty, not
   zero. **Given** the current period is still running, **Then** it shows the data to date.

---

### User Story 4 - Read period by period in the table (Priority: P2)

A table lists each period, newest first, with sessions, sets completed out of total, volume, change,
top set, estimated 1RM and average RPE.

**Why this priority**: It gives exact values behind the charts, but the charts already tell the
story.

**Independent Test**: Compare each table row against the charts and against hand calculations.

**Acceptance Scenarios**:

1. **Given** weekly periods, **When** the table is shown, **Then** the newest week is first and every
   column matches the charts for that week.
2. **Given** a value that cannot be calculated, **When** it is shown, **Then** it reads "—", never 0.

---

### User Story 5 - Coach sees the trainee list (Priority: P2)

A coach opens "Trainees" in the sidenav. They see each trainee of the programs they coach, with
last session, status and completion rate. They can search and filter the list.

**Why this priority**: Coaches need to know who is training and who has stopped before they look
at anyone's details.

**Independent Test**: Seed a coach with an active, a this-week and an inactive trainee. Check order,
counts, filters, search and completion percentages.

**Acceptance Scenarios**:

1. **Given** a user who coaches at least one program, **When** the sidenav is shown, **Then** it has
   a "Trainees" link. **Given** a user who coaches none, **Then** it does not.
2. **Given** the list, **When** it opens, **Then** each row shows handle, email, program, last
   session date and time, and status, sorted by last session with the most recent first.
3. **Given** the list header, **When** it is shown, **Then** it shows the total trainees and how many
   trained this week.
4. **Given** the All, This week and Inactive filters, **When** they are shown, **Then** each carries
   its count. **When** one is selected, **Then** only matching trainees are listed.
5. **Given** a search term, **When** it matches part of a handle or email, **Then** only those
   trainees are listed.
6. **Given** an active trainee, **When** their row is shown, **Then** it shows the percentage of their
   Completed sets out of Completed and Attempted sets in the last 28 days, including today.
7. **Given** a user who coaches none, **When** they open the trainee list's address, **Then** the
   program list opens.

---

### User Story 6 - Coach opens a trainee's dashboard (Priority: P2)

From the list, a coach opens a trainee's progress dashboard. It has the same filters, charts and
table, limited to the programs that coach coaches.

**Why this priority**: It is the coaching payoff of stories 1 to 5. It reuses story 1 with a
different scope.

**Independent Test**: Seed a trainee with sets in a program the coach coaches and in a program
they do not. Open the trainee from the list and check that only the coached program's sets count.

**Acceptance Scenarios**:

1. **Given** the trainee list, **When** the coach selects a trainee, **Then** that trainee's
   dashboard opens with the trainee's handle in the header and an "All trainees" button.
2. **Given** the coach's view of a trainee, **When** it is shown, **Then** the "Trainees" link stays
   highlighted.
3. **Given** a trainee with sets in a program the coach does not coach, **When** the coach views the
   dashboard, **Then** those sets are not counted and their exercises are not listed.
4. **Given** "All trainees", **When** it is selected, **Then** the trainee list opens.
5. **Given** a user who does not coach a trainee, **When** they try to open that trainee's dashboard
   directly, **Then** access is refused and no data is shown.

---

### User Story 7 - Sidenav on every authenticated screen (Priority: P3)

The sidenav replaces the top bar on every screen behind sign in, including the program list and
every program screen. On mobile, a top bar with a menu button opens the sidenav as a drawer.

**Why this priority**: It is needed to reach the new screens. It touches every existing screen, so
it must change their navigation only.

**Independent Test**: Visit each authenticated screen at both widths. Check the highlighted link,
the session bar, Log out, and that every program screen function still works.

**Acceptance Scenarios**:

1. **Given** any authenticated screen on desktop, **When** it is shown, **Then** the sidenav is on
   the left with the app name, the links, and a session bar at the bottom. The session bar has the
   profile picture, handle, email and a Log out button with its icon in the danger colour.
2. **Given** a long page on desktop, **When** the user scrolls, **Then** the sidenav stays in view.
3. **Given** any authenticated screen on mobile, **When** the user taps the menu button in the top
   bar, **Then** the sidenav opens as a drawer.
4. **Given** sign in or sign up, **When** it is shown, **Then** there is no sidenav.
5. **Given** a program screen with the deleted-trainee notice, **When** it is shown with the
   sidenav, **Then** the notice stays visible at the top.
6. **Given** Log out in the session bar, **When** it is selected, **Then** the user is signed out as
   with the former top bar button.

### Edge Cases

- No performed sets in the window: a message is shown with a "Show all time" button that switches
  the window to All.
- The user has no performed sets at all: the exercise picker is empty and the empty message is
  shown. "Show all time" is not offered, because it would change nothing.
- The "All" range has no previous window: changes against the previous window read "—".
- No prescribed RPE in the window: the RPE difference reads "—". Average RPE uses only sets with a
  performed RPE (a Completed set with no performed RPE takes the prescribed one).
- A set has reps but no weight: it adds to total reps but not to volume load, top set or estimated
  1RM.
- A set's status goes back to Pending: it loses its performed date and leaves all analytics.
- A Completed set changes to Attempted, or the other way: it keeps its place in time and counts in
  its new status.
- A trainee's account is logically deleted (R-13): the coach still sees them in the list. Their
  dashboard shows the deleted-trainee notice at the top.
- The same person is a trainee in two programs the coach coaches: they appear once, with the
  programs listed, and their dashboard combines both programs.
- A trainee has never performed a set: they appear with no last session ("—"), they count as
  Inactive, and they show no completion percentage.
- Two exercises share a name but are different exercises (for example a custom exercise): they are
  listed and analysed separately.
- Long handles, emails, program and exercise names are cut off as drawn and never push controls off
  screen. The full text stays available.
- At widths between 390 and 1920 px: nothing overlaps, nothing is clipped, and the page does not
  scroll sideways.

## Requirements *(mandatory)*

### Functional Requirements

**Access and scope**

- **FR-001**: Every signed-in user MUST be able to open their own progress dashboard from a
  "Progress" link in the sidenav.
- **FR-002**: A user's own dashboard MUST include the sets they performed in every program they
  train in: programs they own and coach-owned copies they train on.
- **FR-003**: A coach MUST be able to see the dashboard of each of their trainees. It MUST include
  only the sets in the programs that coach coaches for that trainee. Every other user MUST be
  refused.
- **FR-004**: The dashboard MUST be read only. No set, program or note may be changed from it.

**Performed set data**

- **FR-005**: Analytics MUST use only sets marked Completed or Attempted. Pending sets MUST be
  ignored.
- **FR-006**: Each set MUST store the date and time it was performed. It is recorded when the set is
  marked Completed or Attempted, kept when it moves between those two statuses, and cleared when it
  returns to Pending.
- **FR-007**: Sets of the same exercise MUST be combined across every program the viewer may see
  for the person being viewed.
- **FR-008**: On a Completed set, an empty performed field MUST take the planned value of that
  field. On an Attempted set, an empty performed field MUST stay empty.

**Filters**

- **FR-009**: The user MUST select exactly one exercise. The list MUST offer only exercises with
  performed sets in scope.
- **FR-010**: Results MUST be grouped daily, weekly (Monday to Sunday) or monthly, as the user
  chooses.
- **FR-011**: The time window MUST be set by From and To dates, or by the quick ranges 4W, 12W, 6M,
  1Y and All. Quick ranges end today. All starts at the first performed set.
- **FR-012**: If From is not before To, an error message MUST be shown on the field and results MUST
  NOT be recalculated.
- **FR-013**: The user MUST be able to change the weight and distance display units. Stored values
  MUST NOT change. The choice MUST follow the same device-level display unit preference as program
  screens (feature 004).

**Summary**

- **FR-014**: The header MUST show the number of sessions, the Completed sets out of all Completed
  and Attempted sets, and the date range of the window. A session is a calendar day with at least
  one performed set of the selected exercise.
- **FR-015**: Summary cards MUST show estimated 1RM, volume load, percentage of sets completed and
  average RPE.
- **FR-016**: The estimated 1RM card MUST show the best estimated 1RM in the window, the same value
  the chart highlights. Its change MUST run from the first period with data to the last.
- **FR-017**: Volume load and sets completed MUST show their change against the previous window of
  the same length.
- **FR-018**: Average RPE MUST show its difference from the average prescribed RPE of the same sets.

**Calculations**

- **FR-019**: Estimated 1RM MUST be calculated per set from performed weight and reps, using the
  shared calculation library as the constitution requires. A period's value is its best set.
- **FR-020**: Volume load MUST be the sum of performed reps × weight.
- **FR-021**: Top set weight MUST be the heaviest performed weight in the period. Total reps,
  distance and time MUST be sums. Power MUST be the average of the sets that have a power value.
- **FR-022**: A value that cannot be calculated MUST be shown as "—", never as zero.

**Charts and table**

- **FR-023**: An estimated 1RM line chart MUST plot the best set of each period and highlight the
  best value in the window.
- **FR-024**: A metric histogram MUST show one bar per period for the chosen metric: volume load,
  top set weight, total reps, distance, time or power. Only metrics the exercise's columns support
  MUST be offered.
- **FR-025**: Hovering or focusing a bar MUST show the period, value, change against the previous
  period and number of sets.
- **FR-026**: Periods without training MUST stay empty. A period still in progress MUST show its
  data to date.
- **FR-027**: A set outcomes chart MUST show Completed and Attempted sets per period.
- **FR-028**: An effort chart MUST compare performed RPE with prescribed RPE per period.
- **FR-029**: A breakdown table MUST list every period in the window, newest first, with no limit
  on the number of rows and no "show more" control. Each row has sessions, sets completed out of
  total, volume, change against the previous period, top set, estimated 1RM and average RPE.
- **FR-030**: With no performed sets in the window, a message MUST be shown with a "Show all time"
  button that sets the window to All.

**Trainee list**

- **FR-031**: The sidenav MUST show a "Trainees" link only to users who coach at least one program,
  that is, own a program shared with a trainee under trainee permissions.
- **FR-032**: The list MUST show each trainee of those programs once, with handle, email,
  program(s), date and time of last session, and status. It MUST be sorted by last session, most
  recent first, with trainees who have never trained last.
- **FR-033**: The header MUST show the total number of trainees and how many trained this week.
- **FR-034**: Filters All, This week and Inactive MUST each show their count. A trainee trained
  this week if they performed at least one set in the current calendar week, from Monday through
  today. A trainee is Inactive if they
  performed no set in the last 14 days. Only sets in the coach's programs count.
- **FR-035**: The user MUST be able to search trainees by part of their handle or email, case
  ignored.
- **FR-036**: Trainees who are not Inactive MUST show the percentage of Completed sets out of
  Completed and Attempted sets in the last 28 days, including today.
- **FR-037**: A user who coaches none MUST be sent to the program list when they open the trainee
  list.

**Coach's view of a trainee**

- **FR-038**: Selecting a trainee MUST open their dashboard with the same filters, charts and table.
  The header MUST show the trainee's handle and an "All trainees" button back to the list.
- **FR-039**: While a coach views a trainee, the "Trainees" link MUST stay highlighted.

**Navigation**

- **FR-040**: Every authenticated screen MUST show the sidenav, including the program list and the
  program screens for editing, trainee view, and view and copy. Sign in and sign up MUST NOT show
  it.
- **FR-041**: The sidenav MUST replace the current top bar and its Log out button. It holds the app
  name, the links, and a session bar with profile picture, handle, email and Log out.
- **FR-042**: On desktop the sidenav MUST stay in view while the page scrolls, with the session bar
  at the bottom. On mobile, a top bar with a menu button MUST open it as a drawer.
- **FR-043**: The link of the current section MUST be highlighted.
- **FR-044**: No existing function of the program screens may be removed or weakened. The
  deleted-trainee notice (R-13) MUST stay visible at the top.

**Mobile**

- **FR-045**: On mobile, the dashboard filters and charts MUST stack in one column. The breakdown
  table MUST show only period, volume, change against the previous period and estimated 1RM.
- **FR-046**: On mobile, each trainee MUST be shown as a card with the same information as the
  desktop row.

**Design and visual check**

- **FR-047**: The new screens MUST match the frames listed in Design Reference. The accepted
  differences so far are the missing workspace switcher and the breakdown table rows beyond the 5
  drawn.
- **FR-048**: The visual check MUST follow the procedure of feature 006: it lives in the web app's
  visual test suite and runs inside Docker Compose with its own database. It MUST be written first
  and fail before the screens are built.
- **FR-049**: Visual check targets MUST be generated from the design file. The seeded data MUST be
  the data drawn in the frames, with the current date fixed to Dec 20, 2026.
- **FR-050**: Each frame MUST be captured at its width and compared. Position, size, padding, gap,
  radius and border MUST be within 1 px. Colour and type style MUST match exactly. Element order
  and visible wording MUST match.
- **FR-051**: Each new screen MUST pass the audit: no sideways scroll, clipping or overlap from 390
  to 1920 px. Every control MUST be reachable by keyboard and have an accessible name and visible
  focus.
- **FR-052**: Surfaces without a frame MUST be screenshotted at both widths and reviewed by eye.
- **FR-053**: Every difference MUST be fixed, or recorded as an accepted exception with its reason
  once the design owner approves it. The design owner MUST review frame and app screenshots side by
  side and accept every new screen.
- **FR-054**: Only the new screens listed in Design Reference are checked. Existing screens are not
  visually checked in this feature, but FR-044 still applies to them.

**Out of scope (MUST NOT be built)**

- **FR-055**: Comparing several exercises or trainees at once, exporting or sharing analytics,
  goals, alerts, recommendations, readiness, fatigue, workload ratio, wearable metrics,
  bodyweight-relative metrics, and inviting, adding or removing trainees from the list.
- **FR-056**: Workspaces, including the switcher, creating workspaces and filtering by workspace.
  Coaches are identified by the programs they coach.

### Key Entities

- **Performed set**: A set marked Completed or Attempted. It has an exercise, its performed values
  (with planned values filling the gaps of a Completed set), its prescribed values, its status and
  its performed date and time. It belongs to one program and one trainee.
- **Period**: A day, a Monday-to-Sunday week, or a calendar month, inside the time window. It holds
  the metrics of the sets performed in it.
- **Time window**: From and To dates, or a quick range. It is used with the previous window of the
  same length for comparisons.
- **Trainee (as seen by a coach)**: A person who trains on at least one program the coach coaches.
  It has handle, email, programs, last session, status (this week, active, Inactive) and 28-day
  completion rate.
- **Display unit preference**: The viewer's weight and distance units, kept on their device. It is
  shared with the program screens.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the seeded data set, every number on the dashboard, trainee list and table equals
  the hand-calculated value, to the displayed precision.
- **SC-002**: A user can go from any screen to the progress of a chosen exercise in 3 interactions
  or fewer.
- **SC-003**: A coach can find a trainee who has not trained in 14 days in 2 interactions or fewer
  from any screen.
- **SC-004**: The dashboard shows results for a year of daily training on one exercise in under 2
  seconds.
- **SC-005**: All listed frames are compared, with zero differences that are neither fixed nor
  recorded as accepted exceptions.
- **SC-006**: Every task that could be done on the program list and program screens before this
  feature can still be done after it.
- **SC-007**: No user can see a set from a program they neither train on nor coach: 0 leaks across
  the access tests.
- **SC-008**: The design owner accepts every new screen.

## Assumptions

- A coach is the owner of a program shared with another user under trainee permissions (R-06), as
  the empty state copy in the design says. That user is the coach's trainee for that program.
- Sets already Completed or Attempted before this feature get their performed date from the
  program history entry that recorded the status change (R-08). Where none exists, the set has no
  date and is left out of analytics.
- The performed date is set by the system and cannot be edited in this feature.
- "Today", "this week", "last 14 days" and calendar days use the viewer's local
  time.
- Prescribed RPE comes from the set's planned RPE value. Sets with no RPE column are left out of
  the RPE figures.
- Average RPE and the RPE difference count only sets that have both a performed and a prescribed
  RPE.
- The estimated 1RM formula is the one the shared calculation library offers and the project
  already uses. Sets above the formula's rep range are treated as the library decides.
- Volume load is shown in tonnes for kg and the drawn equivalent for lbs, as drawn
  ("Sum of performed reps × weight, in tonnes").
- Change values are shown as a difference in the metric's unit. The design file decides where a
  percentage is shown instead.
- Constitution v1.4.0 (2026-12-20) amends the Design System for the sidenav: the Nav item,
  Sidenav, Session bar and Mobile top bar components, and the sidenav layout. It replaces the
  former top bar with Log out.
- Feature 006 is in place. Its visual check procedure, Docker Compose setup and design target
  generation are reused.
- R-12 is respected: analytics are shown only to the user and their coach, inside the app, with no
  export path.
