# Feature Specification: Hub, Program Visibility and Public Profiles

**Feature Branch**: `feat/hub|public-profile|program-visibility` (spec directory
`009-hub-public-profiles`; 008 is reserved for the account and authentication feature)

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Build the feature described in hub-spec.md" (program visibility,
copying rules, ratings, tags, description, the Hub, public profiles, coaching reviews and coaching
requests). Confirmed by the user: public means visible to users with an active session.

## Design Reference

The constitution's **Design System** section and the design file `pwr-bldr-ux.figcraft` define how
the screens look. This spec does not restate their values. It says which screens must match which
frames. "Desktop" means 1440 px wide and "mobile" means 390 px wide.

| Screen | Frames | Page |
|---|---|---|
| Hub | Hub, Hub · Filtered by tags, Hub · Tag menu open, Hub · No results, Hub · Mobile, Hub · Filtered by tags · Mobile | Hub |
| Public profile | Profile · Public view, Profile · Public view · Mobile | Profile · Public view |
| Public profile loading | Loading · Public profile, Loading · Public profile · Mobile | Loading states |
| Visibility, rating and copying | Program visibility, rating and copying — states | Programs |
| Program tags | Program tags — edit states | Programs |
| Program screens | Program editor, Program Trainee View Mode, Program View and Copy Mode, each with its Mobile frame | Programs |
| Dialogs | Dialog · Make program private, Dialog · End coaching | Programs |
| Sidenav with Hub link | Sidenav — states, Nav drawer · Mobile | Programs |

**Accepted differences**:

- The workspace switcher is not built. The links move up into its place.
- The Visibility select drawn in the owner's view mode is only built in edit mode. In view mode the
  owner sees the "Public" or "Private" tag, like everyone else.
- The statuses, done values, set notes, failure reasons and 1RM values drawn in "Program View and
  Copy Mode" are empty for visitors.

**Not drawn**, composed from existing components and reviewed by eye: the description field, writing
a review, the coaching requests, the trainee's "End coaching" button and dialog, the Hub filtered by
user, the profile of a user who does not coach, the Hub loading state and all error states.

## Clarifications

### Session 2026-12-24

- Q: Who can see something public? → A: Any user with an active session, never the whole internet.
- Q: Can someone save a copy whose percentages have no weight yet, when today a set with a
  percentage requires a weight? → A: Yes, but only for lifts listed with an empty 1RM. Otherwise a
  copier could not rename or edit the copy before entering every 1RM (default chosen while
  specifying; see FR-030).
- Q: When does the "Make private" confirmation appear, if visibility is applied with "Save
  changes"? → A: On "Save changes", because that is when people lose access (default).

### Session 2026-12-27

- Q: How are history hashes kept unique when one owner has several programs with identical content?
  → A: The program's id is part of what the hash is computed from.
- Q: What happens to history entries saved with the old hash, without the program's id? → A: The
  upgrade recalculates all of them with the id, so only one way of computing the hash remains.
- Q: How is the coach named on a trainee's program, now that display names exist? → A: By display
  name, or by handle without one, instead of by email.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Publish a program and let others view it (Priority: P1)

An owner makes a program public from edit mode. Any signed-in user can then open it and see the
plan, but none of the owner's training data. Private programs stay limited to the owner and the
people they are shared with.

**Why this priority**: Everything else in the feature depends on programs being public or private,
and a leak of training data here would be the worst failure of the feature.

**Independent Test**: Publish a program that has completed sets, notes and 1RMs. Open it by its
address as an unrelated user and check both what is shown and what is sent. Make it private and
check that access ends.

**Acceptance Scenarios**:

1. **Given** existing programs, a new program and any copy, **When** they are opened by their owner,
   **Then** they are private.
2. **Given** the owner in edit mode, **When** they choose Public and save, **Then** the program shows
   a "Public" tag and any signed-in user can open it.
3. **Given** a user with full permissions, **When** they edit the program, **Then** they have no
   Visibility select, and an attempt to change visibility by any other means is rejected.
4. **Given** a public program with completed sets, done values, set notes, failure reasons and 1RMs,
   **When** a visitor opens it, **Then** every set is Pending, those fields are empty, the lifts are
   listed without values, and values calculated from a 1RM are empty.
5. **Given** the same program, **When** the data sent to the visitor is inspected, **Then** the
   training data is absent from it.
6. **Given** a public program with 1,284 copies, **When** the owner chooses Private and saves,
   **Then** the drawn dialog states that number. **When** they confirm, **Then** visitors lose access
   and the copies stay with their owners.
7. **Given** a coached copy with active coaching, **When** the coach tries to make it public,
   **Then** it is refused with an explanation.
8. **Given** a public program, **When** its owner tries to publish another one with the same name,
   structure and content, **Then** it is refused and they are told that they already published this
   exact program.
9. **Given** a private program, **When** a user with no share opens its address, **Then** they see
   "not found", the same as for a program that does not exist.

---

### User Story 2 - Copy programs under the new rules (Priority: P1)

Any signed-in user can copy a public program into their own programs. A private program can only be
copied by its owner. Everyone else sees why copying is off.

**Why this priority**: Copying is the purpose of publishing. The rules also change what existing
shares allow, so they must ship together with visibility.

**Independent Test**: Try to copy one private and one public program as owner, full permissions
user, view and copy user, trainee and visitor. Check the result and the notice in each case.

**Acceptance Scenarios**:

1. **Given** a public program, **When** a visitor copies it, **Then** they own a private copy with
   full permissions, all sets Pending, no ratings, 0 copies, and the same description and tags.
2. **Given** a copy made by someone other than the owner, **When** it is opened, **Then** its lifts
   are listed with empty 1RMs, and values calculated from them are empty. **When** the new owner
   enters a 1RM, **Then** those values are calculated.
3. **Given** the owner copies their own program, **When** the copy is opened, **Then** it keeps the
   1RMs, as today.
4. **Given** a private program shared with full permissions or view and copy only, **When** the
   recipient opens it, **Then** there is no copy button and the notice "Copying is off" is shown.
5. **Given** a trainee being coached, **When** they open the program, **Then** the notice "Copying is
   off while you are coached" is shown and there is no copy button.
6. **Given** any user for whom copying is off, **When** they attempt the copy by any other means,
   **Then** it is rejected.

---

### User Story 3 - Find programs on the Hub (Priority: P1)

A user opens "Hub" in the sidenav and browses all public programs. They search by name, sort, and
load more.

**Why this priority**: Without the Hub nobody finds a public program unless they are given its
address.

**Independent Test**: Seed the programs drawn in the frames. Check the cards, the total, each sort
order, search, "Load more" and the empty result.

**Acceptance Scenarios**:

1. **Given** any signed-in user, **When** the sidenav is shown, **Then** "Hub" is between Programs
   and Progress and is highlighted while the Hub is open.
2. **Given** public programs from several users, including the viewer's own, **When** the Hub opens,
   **Then** the first 8 are listed by number of copies, highest first, and the header shows the
   total.
3. **Given** more than 8 results, **When** "Load more" is selected, **Then** the next 8 are added
   without repeating any. **When** none are left, **Then** the button is gone.
4. **Given** the Stars order, **When** it is selected, **Then** the highest average is first and
   programs without ratings are last. **Given** Name, **Then** the order is A to Z.
5. **Given** a search text, **When** it matches part of a program name in any case, **Then** only
   those programs are listed and the header reads like "4 of 214 public programs".
6. **Given** a search, tags and an order, **When** the user opens a program and goes back, **Then**
   all three are kept.
7. **Given** nothing matches, **When** the list is shown, **Then** it reads "No programs match" with
   "Clear filters", which removes the search and all filters.
8. **Given** a public program whose author's account is deleted, **When** it is listed, **Then** it
   shows the author's handle without a link.

---

### User Story 4 - Describe and tag programs, and filter by tag (Priority: P2)

Owners and users with full permissions add up to 5 tags and a short description. Hub users filter
by one or more tags.

**Why this priority**: Tags and descriptions make the Hub useful once it holds many programs, but
search and sorting already work without them.

**Independent Test**: Add tags by Enter, comma and suggestion, reach the limit, save, publish, and
filter the Hub by two of them.

**Acceptance Scenarios**:

1. **Given** edit mode, **When** the user types a tag and presses Enter or comma, or selects a
   suggestion, **Then** it is added, and it is stored with "Save changes".
2. **Given** a program with the tag "Hypertrophy", **When** "hypertrophy" is added, **Then** it is not
   repeated.
3. **Given** 5 tags, **When** the field is shown, **Then** it accepts no more and reads "5 of 5 tags.
   Remove one to add another."
4. **Given** a tag used only in private programs, **When** another user types it, **Then** it is not
   suggested.
5. **Given** text with no exact match, **When** suggestions are open in edit mode, **Then** a "Create"
   option is offered. **Given** the Hub filter, **Then** it is not, and only existing tags can be
   added.
6. **Given** two tags in the Hub filter, **When** results are shown, **Then** each program has both.
7. **Given** a description of up to 160 characters, **When** the program is public, **Then** its Hub
   card shows it. **Given** none, **Then** the card has no such line.

---

### User Story 5 - Rate public programs (Priority: P2)

A user rates someone else's public program from 1 to 5 stars, and can change or remove the rating.

**Why this priority**: Ratings help people choose between programs but need published programs and
visitors first.

**Independent Test**: Rate a public program as two users, change one rating and remove the other,
checking the average and count each time.

**Acceptance Scenarios**:

1. **Given** a public program the user does not own, **When** they pick 4 stars, **Then** the button
   reads "Your rating: 4" and the average and count update.
2. **Given** an existing rating, **When** they pick another value, **Then** it replaces the first.
   **When** they select "Remove rating", **Then** it no longer counts.
3. **Given** the owner, **When** they open their program, **Then** they cannot rate it, by any means.
4. **Given** no ratings, **When** the program is shown, **Then** it reads "No ratings yet".
5. **Given** a rated program made private, **When** someone it is shared with opens it, **Then** they
   see no ratings or copies and cannot rate. The owner still sees both. **When** it is made public
   again, **Then** the ratings are back.

---

### User Story 6 - End coaching from either side (Priority: P2)

The coach or the trainee ends coaching. The trainee becomes the owner of the copy and is told so.

**Why this priority**: The copying rule for trainees is only fair if they can end coaching
themselves.

**Independent Test**: End coaching once as coach and once as trainee, and check ownership, access
and the notice for both people.

**Acceptance Scenarios**:

1. **Given** a trainee on their coached program, **When** they select "End coaching" and confirm,
   **Then** they become the owner and the coach loses access.
2. **Given** the coach, **When** they end coaching with the drawn dialog, **Then** the result is the
   same.
3. **Given** a former trainee, **When** they open the program, **Then** "Coaching ended. This program
   is yours now." is shown until they dismiss it. **When** they return on any device after
   dismissing it, **Then** it is not shown.
4. **Given** a trainee whose account is deleted, **When** the coach opens the copy, **Then** it is
   read only, cannot be copied, and shows the existing deleted-trainee notice.
5. **Given** a coach whose account is deleted, **When** the trainee opens the copy, **Then** they own
   it and see the coaching ended notice.

---

### User Story 7 - View a public profile (Priority: P3, needs the account feature)

Any signed-in user opens `/@handle` and sees who the person is and their featured programs.

**Why this priority**: It needs the handle, picture, bio and settings of the account feature, which
must be merged first.

**Independent Test**: Open the profiles of a coach, a user who does not coach, a deleted user and an
unknown handle, each with the settings on and off.

**Acceptance Scenarios**:

1. **Given** a visitor without a session, **When** they open a profile address, **Then** they are sent
   to login and then back to that profile.
2. **Given** a user, **When** their profile opens, **Then** it shows picture or initials, display
   name, handle, bio, number of public programs and the month they joined, and never their email,
   phone number or private programs.
3. **Given** a user with at least one active trainee, **When** their profile opens, **Then** it also
   shows the "Coach" tag and the number of active trainees.
4. **Given** 8 public programs, **When** the profile opens, **Then** the 6 most copied are shown, and
   "See all 8 on the Hub" opens the Hub with only that user's programs and a visible way to remove
   the filter.
5. **Given** "Feature public Hub programs" is off or there are no public programs, **When** the
   profile opens, **Then** the section is absent.
6. **Given** "Share profile", **When** it is selected, **Then** the profile's link is copied and the
   user is told so.
7. **Given** a deleted account or unknown handle, **When** the address is opened, **Then** the profile
   shows as not found.

---

### User Story 8 - Review a coach (Priority: P3, needs the account feature)

A trainee coached for 4 weeks or more leaves a star rating and an optional text on the coach's
profile.

**Why this priority**: Reviews help people choose a coach, but need profiles to exist.

**Independent Test**: Seed trainees coached for 27 and 28 days. Check who can review, then write,
edit and remove a review and check the summary.

**Acceptance Scenarios**:

1. **Given** a trainee coached for 28 days, even if coaching has ended, **When** they open the coach's
   profile, **Then** "Leave a review" is shown. **Given** 27 days, **Then** it is not, and an attempt
   by any other means is rejected.
2. **Given** a review form, **When** no stars are chosen or the text exceeds 500 characters, **Then**
   it cannot be sent. **When** stars are chosen without text, **Then** it can.
3. **Given** an existing review, **When** the trainee returns, **Then** they can edit or remove it, and
   cannot add a second one.
4. **Given** 23 reviews, **When** the profile opens, **Then** it shows the average, the count, the
   breakdown from 5 to 1 stars and the first 4 reviews. "See all 23 reviews" shows the rest on the
   same page.
5. **Given** a review whose author's account is deleted, **When** the profile opens, **Then** it is
   neither shown nor counted.
6. **Given** "Show coaching reviews" is off, **When** the profile opens, **Then** the rating and
   reviews are absent, and are not sent to the viewer.

---

### User Story 9 - Request coaching (Priority: P3, needs the account feature)

A user asks a coach for coaching from their profile. The coach accepts by choosing a program, or
declines.

**Why this priority**: It turns a profile visit into a coaching relationship, and builds on
profiles and trainee sharing.

**Independent Test**: Send, cancel, send again, then accept one request and decline another.

**Acceptance Scenarios**:

1. **Given** "Accept new trainees" is on, **When** another user opens the profile, **Then** "Request
   coaching" is shown. It is absent when the setting is off, on one's own profile, and for users
   already coached by that person.
2. **Given** a sent request, **When** the user returns, **Then** the button reads "Request sent" and
   lets them cancel it. A second pending request cannot be created.
3. **Given** pending requests, **When** the coach opens Trainees, **Then** the requests are at the top
   and each can be accepted or declined.
4. **Given** a user with a pending request but no trainees, **When** the sidenav is shown, **Then**
   "Trainees" is present and opens the screen.
5. **Given** "Accept", **When** the coach chooses one of their programs, **Then** it is shared with
   trainee permissions as today, and the request leaves the list.

### Edge Cases

- A visitor has a public program open when it becomes private: their next action shows that the
  program was not found. Nothing they could not see is revealed.
- A public program is edited until it is identical to another public program of the same owner: the
  save is refused with the same message as publishing.
- A program was made private and an identical one is published: allowed. Making the first public
  again is refused.
- Two programs differ only in training data, 1RMs, tags or description: they count as identical.
- The Visibility change is saved while the program changed elsewhere: the existing conflict message
  applies and visibility is not changed.
- The author typed a percentage and the weight is calculated: visitors see the percentage and an
  empty weight. The author typed a weight and the percentage is calculated: visitors see only the
  weight.
- An owner deletes a public program: it leaves the Hub, and its copies stay.
- A program without weeks or training days is public: its card reads "0 weeks · 0 days/wk".
- An owner creates, copies or receives several identical programs, also without weeks: each one is
  created, with its own history.
- Weeks have different numbers of training days: the card shows the highest.
- Counts of one read "1 rating", "1 copy" and "1 week".
- A program's order changes while the user loads more: no program is listed twice.
- A handle that looks like a reserved address: profiles always start with "@", so they cannot clash
  with other screens.
- A coach turns off "Accept new trainees" with requests pending: the requests stay and can be
  answered.
- The requester deletes their account or is coached by that person through another share: the
  pending request disappears.
- The coach who accepts has no program to choose: the dialog says so and offers no confirmation.
- Coach and trainee end coaching at the same time: it ends once, and the second person sees that it
  has already ended.
- Long names, tags, handles and descriptions never push controls off screen or scroll the page
  sideways.

## Requirements *(mandatory)*

### Functional Requirements

**Visibility**

- **FR-001**: Every program MUST be private or public. Existing programs, new programs and copies
  MUST be private.
- **FR-002**: Only the owner MUST be able to see the Visibility select and change visibility. The
  select is in edit mode and takes effect with "Save changes". A change by anyone else MUST be
  rejected by the server.
- **FR-003**: Outside edit mode, everyone who can open the program MUST see a "Public" or "Private"
  tag beside its name.
- **FR-004**: A private program MUST open only for its owner, the people it is shared with, and the
  coach described in FR-037. For anyone else it MUST be indistinguishable from one that does not
  exist.
- **FR-005**: Any user with an active session MUST be able to view, copy and, unless they own it,
  rate a public program. Being public MUST NOT let them edit it.
- **FR-006**: Visitors, meaning users who neither own the program nor have it shared with them, MUST
  be given the plan only: every set Pending, with done values, set notes and failure reasons empty,
  1RM values empty with their lifts still listed, and values calculated from a 1RM empty. Values
  typed by the author and block notes MUST be included.
- **FR-007**: The data in FR-006 MUST be left out of everything sent to the visitor, not only hidden.
- **FR-008**: The owner and the people the program is shared with MUST keep seeing what they see
  today.
- **FR-009**: Saving a change from public to private MUST ask for confirmation with the drawn dialog,
  including the number of copies made by others. Cancelling MUST return to edit mode with the draft
  intact.
- **FR-010**: A coached copy MUST NOT be made public while coaching is active.
- **FR-011**: A save that would leave the owner with two identical public programs MUST be refused,
  telling them that they already published this exact program (R-17). Identity covers name,
  structure and content of the plan as a visitor sees it. Visibility, tags, description, training
  data and 1RMs do not count.
- **FR-012**: Visitors MUST be able to open the details and images of custom exercises used in a
  public program. Those exercises MUST NOT appear in the visitors' exercise search.
- **FR-013**: Visibility, tag and description changes MUST be recorded in the program history (R-08).
- **FR-013a**: The hash of every history entry MUST be computed from the program's id as well as
  its content, owner and previous hash (R-08), so that no two programs share one. Creating, copying
  or assigning a program MUST therefore succeed even when the owner already has an identical one.
  The comparison in FR-011 MUST NOT include the id, or identical programs would never be found.
- **FR-013b**: The upgrade MUST recalculate the hashes of all existing history entries as in FR-013a,
  in order, and MUST change nothing else in them. Every existing program's history MUST pass the
  history check afterwards. If a history does not pass the check before the upgrade, the upgrade
  MUST stop without changing anything, so that an altered history is never made to look valid
  (default).

**Ratings and copies shown on a program**

- **FR-014**: A user other than the owner MUST be able to give a public program one rating from 1 to
  5 stars, change it and remove it.
- **FR-015**: A public program MUST show its average with one decimal, number of ratings and number
  of copies to everyone. Without ratings it MUST read "No ratings yet". On a private program only
  the owner MUST see or receive them.
- **FR-016**: The number of copies MUST count only copies made by users other than the owner. It MUST
  NOT count copies created for trainees.
- **FR-017**: Ratings MUST be kept while a program is private and return when it is public again.

**Tags and description**

- **FR-018**: The owner and users with full permissions MUST be able to add and remove up to 5
  optional tags in edit mode, by Enter, comma or selecting a suggestion.
- **FR-019**: Tags MUST be 1 to 24 characters, equal regardless of case and surrounding spaces, and
  not repeated in a program.
- **FR-020**: Suggestions MUST come only from tags of public programs. In edit mode a "Create" option
  MUST be offered when there is no exact match.
- **FR-021**: With 5 tags the field MUST accept no more and show "5 of 5 tags. Remove one to add
  another."
- **FR-022**: Outside edit mode, tags MUST be shown under the program name to everyone who can open
  the program.
- **FR-023**: The owner and users with full permissions MUST be able to write an optional description
  of up to 160 characters in edit mode.

**Copying**

- **FR-024**: A private program MUST be copied only by its owner. A public program MUST be copyable by
  any user with an active session. The server MUST enforce this.
- **FR-025**: People who can open a private program but not copy it MUST see the drawn notice:
  "Copying is off while you are coached" for a trainee being coached, "Copying is off" for others.
- **FR-026**: A copy MUST belong to the person who made it, with full permissions, private, all sets
  Pending, no done values, set notes or failure reasons, no ratings and 0 copies. It MUST keep the
  description and tags.
- **FR-027**: In a copy made by someone other than the owner, the lifts MUST be listed with empty 1RM
  values, and values calculated from a 1RM MUST be empty.
- **FR-028**: When a 1RM is entered in such a copy, the values that depend on it MUST be calculated.
- **FR-029**: An owner's copy of their own program MUST keep its 1RMs. Copies created for a trainee
  MUST keep working as today.
- **FR-030**: A program MUST be saveable while a lift is listed with an empty 1RM, even if its
  percentages have no weight yet. The weight requirement MUST stay as today in every other case.

**End of coaching**

- **FR-031**: Coaching MUST end when the coach ends it, the trainee ends it, the coach's account is
  deleted or the trainee's account is deleted (R-09).
- **FR-032**: The trainee MUST be able to end coaching from their program, after a confirmation that
  says the program becomes theirs and the coach loses access.
- **FR-033**: The coach's confirmation MUST match the drawn "End coaching" dialog.
- **FR-034**: When coaching ends, the trainee MUST become owner of the copy with full permissions and
  the copy MUST stay private, all in one step that either happens completely or not at all.
- **FR-035**: The new owner MUST see "Coaching ended. This program is yours now." on the program until
  they dismiss it. The dismissal MUST follow their account, not the device.
- **FR-035a**: The program screen MUST name the coach by display name, or by handle when they have
  none: in "Coached by …", in the trainee's "End coaching" dialog and in the notice of FR-035. The
  coach's email MUST NOT be sent for these. The program list keeps showing emails, as today.
- **FR-036**: When coaching ends for any reason other than the deletion of the trainee's account, the
  coach MUST lose access to the copy.
- **FR-037**: When it ends because the trainee's account was deleted, that coach MUST keep read only
  access without copying, with the existing deleted-trainee notice (R-13).
- **FR-037a**: Sharing a coached copy again with its own trainee at trainee level MUST create a
  further coached copy (003 FR-004) and MUST leave the earlier coaching link active. A share MUST NOT
  end coaching without the trainee becoming owner (R-09).
- **FR-037b**: While a trainee is coached on a copy, sharing that copy with them at full or view and
  copy only MUST be refused with "End coaching before changing their access.", and nothing MUST change
  (R-16 exception, constitution 3.0.0).

**Hub**

- **FR-038**: Every signed-in user MUST be able to open the Hub from a "Hub" link between Programs and
  Progress in the sidenav.
- **FR-039**: The Hub MUST list the public programs of all users, the viewer's own included.
- **FR-040**: Each card MUST show name, "Public" tag, description, first two tags and how many more
  there are, average stars, number of copies, weeks, training days per week and author's handle.
- **FR-041**: Training days per week MUST be the highest number among the program's weeks.
- **FR-042**: Selecting a card MUST open the program. Selecting the author MUST open their public
  profile, except for deleted accounts, whose handle is shown without a link.
- **FR-043**: The header MUST show the total of public programs, or the matching ones out of the total
  while a search or filter is active.
- **FR-044**: Search MUST match any part of the program name only, ignoring case.
- **FR-045**: The list MUST be sortable by Popularity (copies, the default), Stars (average) and Name.
  Popularity and Stars go from highest to lowest, Name from A to Z. Unrated programs go last in
  Stars. Ties are solved by copies, then by name.
- **FR-046**: Users MUST be able to filter by one or more tags. Results MUST have all of them. Only
  tags suggested from public programs can be added.
- **FR-047**: Search, tags, user filter and order MUST work together, and be kept when returning from
  a program.
- **FR-048**: Results MUST load in groups of 8 with "Load more".
- **FR-049**: Without results the Hub MUST show "No programs match" and "Clear filters".

**Public profile**

- **FR-050**: Every user MUST have a profile at `/@handle`, matching the handle regardless of case,
  visible to any user with an active session. Others MUST be sent to login and then back.
- **FR-051**: The header MUST show picture or initials, display name, handle, bio, number of public
  programs and month joined. Users with an active trainee MUST also show the "Coach" tag and their
  number of active trainees.
- **FR-052**: Email, phone number and private programs MUST NOT be shown or sent.
- **FR-053**: "Share profile" MUST copy the profile's link.
- **FR-054**: The profile of a deleted account MUST be indistinguishable from an unknown handle.
- **FR-055**: The profile MUST list up to 6 public programs, most copied first, with the Hub card
  without its author. "See all on the Hub" MUST open the Hub filtered to that user, with a visible
  way to remove the filter.
- **FR-056**: That section MUST be absent when "Feature public Hub programs" is off or there are no
  public programs.

**Coaching reviews**

- **FR-057**: A coach's profile MUST show the average rating, number of reviews, breakdown from 5 to 1
  stars and the written reviews: the 4 newest first, and the rest on the same page after "See all
  reviews".
- **FR-058**: Each review MUST show the trainee's handle, stars, text, date, how long they were
  coached and the program.
- **FR-059**: Only a user coached by that person for 28 days or more in total MUST be able to review
  them, during or after coaching. Each has one review per coach and can edit or remove it.
- **FR-060**: A review MUST have 1 to 5 stars. Text is optional, up to 500 characters.
- **FR-061**: "Leave a review" MUST be shown only to those who can.
- **FR-062**: With "Show coaching reviews" off, the rating, the reviews and the review button MUST be
  absent and not sent.
- **FR-063**: Reviews by deleted accounts MUST be neither shown nor counted.

**Coaching requests**

- **FR-064**: "Request coaching" MUST be shown when "Accept new trainees" is on, never on one's own
  profile nor to users coached by that person.
- **FR-065**: A user MUST have at most one pending request per coach. While pending, the button reads
  "Request sent" and lets them cancel.
- **FR-066**: The Trainees screen MUST list pending requests at the top, each with Accept and Decline.
  The "Trainees" link and screen MUST also be available to users with pending requests and no
  trainees.
- **FR-067**: Accepting MUST ask the coach to choose one of the programs they own and are not using
  for coaching, and share it with trainee permissions as today. The share and the acceptance MUST
  happen together or not at all.

**Loading, mobile and design**

- **FR-068**: The public profile MUST show the drawn loading skeletons. The Hub MUST show one block
  per card following the "Loading states" guidelines. Both announce that they are loading and stay
  still with reduced motion.
- **FR-069**: The Hub, public profile and program changes MUST be usable on mobile, as drawn, with no
  sideways scroll from 390 to 1920 px.
- **FR-070**: The screens MUST match the frames listed in Design Reference, checked with the visual
  check procedure of feature 007: targets generated from the design file, checks written first and
  failing, position and size within 1 px, exact colours and type styles, and differences fixed or
  recorded as exceptions approved by the design owner.
- **FR-071**: Surfaces without a frame MUST be captured at both widths and reviewed by eye.
- **FR-072**: Existing functions of the program list, program and trainee screens MUST NOT be removed
  or weakened, other than the copying rules of FR-024.

**Out of scope (MUST NOT be built)**

- **FR-073**: Comments, followers, messages, notifications, written reviews of programs, other Hub
  filters, reporting or moderation, the workspace switcher, and the profile settings and account
  deletion screens, which belong to the account feature.

### Key Entities

- **Program**: gains visibility, an optional description, tags, and, after coaching ends, whether its
  new owner has dismissed the notice.
- **Program tag**: a short label on one program, at most 5 in order, compared ignoring case.
- **Program rating**: one user's 1 to 5 stars for one program.
- **Program copy**: a program made from another, knowing whether it was made by a user copying it or
  created for a trainee.
- **Coaching link**: a trainee, a coach and a program (R-15), with when it started, when and why it
  ended.
- **Coaching review**: one trainee's stars and optional text for one coach, with its date, the time
  coached and the program.
- **Coaching request**: one user's request to one coach: pending, accepted, declined or cancelled.
- **Public profile**: the public part of an account. Its data and its three switches belong to the
  account feature.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In access tests covering every role and every way to read a program, 0 pieces of the
  owner's training data or 1RMs reach a visitor.
- **SC-002**: In tests covering every role, 100% of forbidden copies, visibility changes, ratings and
  reviews are rejected even when the screen is bypassed.
- **SC-003**: A user can go from any screen to a copy of a known public program in 4 interactions or
  fewer, plus typing its name.
- **SC-004**: With 1,000 public programs, Hub results appear in under 1 second after changing search,
  tags or order.
- **SC-005**: An owner can publish an existing program in 4 interactions or fewer.
- **SC-006**: For the seeded data, every average, count and order equals the hand-calculated one.
- **SC-007**: All listed frames are compared, with 0 differences that are neither fixed nor accepted.
- **SC-008**: Every task possible before this feature is still possible, except copying a private
  program one does not own.
- **SC-009**: The design owner accepts every new or changed screen.

## Assumptions

- **Dependency on the account feature**: handle, picture, display name, bio, the three switches, the
  shared loading block, account deletion and stored-data version 0007 belong to it. This feature
  uses 0008. Stories 1 to 6 do not depend on it and use the current handle taken from the email.
  Stories 7 to 9, the links to profiles and the Hub's user filter wait until it is merged.
- Account deletion is built by the account feature. This feature defines what it does to coached
  copies (FR-031, FR-034 to FR-037), and the two must be reconciled when merged.
- Constitution v2.0.0 already reflects the copying, public and end-of-coaching rules.
- People with "View and copy only" lose the option to copy existing programs until the owner makes
  them public. This is intended.
- Every copy counts, also several by the same user, and deleting a copy does not lower the count.
- Copies made before this feature by other users count when they can be told apart from copies
  created for trainees.
- Program ratings by accounts deleted later keep counting. Only written coaching reviews are hidden.
- Time coached is the total time with at least one active coaching link between the two people:
  overlapping links count once and gaps do not count.
- A review names the program of the most recent coaching link. The trainee sees this before sending.
- The reviews section is shown for users with an active trainee or at least one review.
- After a request is declined or cancelled, the user may send another.
- When the same tag is written in several ways, suggestions show the most used one.
- A program opened from the Hub keeps "Programs" highlighted, as drawn.
- "Today" and dates use the viewer's local time.
