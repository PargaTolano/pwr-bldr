# Feature Specification: Supabase Authentication, Account Settings and Loading Skeletons

**Feature Branch**: `008-supabase-auth-account-settings`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "@auth-spec.md" (Supabase authentication with migration of existing
users, account settings with profile and security, password recovery, account deletion, and loading
skeletons on every screen that waits for data)

## Design Reference

The constitution's **Design System** section and the design file `pwr-bldr-ux.figcraft` define how
the new screens look. This spec does not restate their values. It says which screens must match
which frames. "Desktop" means 1440 px wide and "mobile" means 390 px wide.

| Screen | Frames | Page |
|---|---|---|
| Profile settings | Account · Profile settings, and Mobile | Account · Dashboard |
| Security | Account · Security, and Mobile | Account · Security |
| Password reset by email | Password reset · From email link, and Mobile | Account · Password reset |
| Password reset by text | Password reset · From SMS code, and Mobile | Account · Password reset |
| Password reset results | Password reset · Success, Password reset · Link expired | Account · Password reset |
| Session check | Loading · Session check, and Mobile | Loading states |
| Program list loading | Loading · Program list, and Mobile | Loading states |
| Program detail loading | Loading · Program, and Mobile | Loading states |
| Trainee list loading | Loading · Trainee list, and Mobile | Loading states |
| Profile settings loading | Loading · Profile settings, and Mobile | Loading states |
| Security loading | Loading · Security, and Mobile | Loading states |
| Choose exercise dialog loading | Loading · Dialog · Choose exercise | Loading states |
| Exercise details dialog loading | Loading · Dialog · Exercise details | Loading states |

**Accepted differences**:

- The Billing link, tab and screens are drawn but not built.
- The workspace switcher, and its block in the session check frame, are drawn but not built.
- The Hub link is drawn in the loading frames but belongs to the hub feature.
- The "Sign out of all other devices" checkbox is drawn but not built. A line of text in its place
  says that other devices will be signed out.
- The delete account description uses the text in FR-073 instead of the drawn one.

**Not drawn**: the two-factor step at login, the setup and management dialogs of each two-factor
method, the recovery codes dialog, the confirm identity dialog, the change password, email and phone
dialogs, the set password dialog, the delete account dialog, the "Check your email" screen after
signup, the two-factor removal request and its pending notice, the first "Forgot password?" screen,
and the "Continue with Google" button. They are composed only from Design System components and
tokens, and reviewed by eye.

## Clarifications

### Session 2026-12-24

- Q: What happens when someone continues with a Google account that is not linked and whose email
  belongs to no account? → A: A new account is created, with Google as its primary method.
- Q: Must new users confirm their email before using the app? → A: Yes. Someone who registers with
  email and password enters the app only after confirming their email.
- Q: What should happen when a user with two-factor turned on has lost every method and all their
  recovery codes? → A: Self-service by email: a confirmed link removes two-factor after a 7-day
  wait, and the user is notified so they can cancel it.
- Q: When a user's email, phone, password or two-factor methods change, should they get a security
  alert by email? → A: Yes, on every change: password, email, phone, Google linked or unlinked,
  two-factor method added or removed, and account deleted. Email changes alert the old address too.
- Q: If some users can't be moved to the new login system during the migration, should the app still
  open for everyone else? → A: Yes. Failed users can't log in until the cause is fixed and the
  migration is run again. They see that their account needs attention, only after entering their
  right password.
- Q: When someone deletes their account, what should happen to programs they had shared with "Full
  permissions" or "View and copy only", outside coaching? → A: People keep the access they have. The
  program still belongs to the closed account, so nobody can change who it is shared with.
- Q: What should a valid handle look like when a user chooses a new one? → A: 3 to 30 characters:
  letters, numbers, dots, underscores and hyphens. Handles created from an email are kept as they
  are until the user changes them.
- Q: Supabase shows recovery codes only when they are created and keeps only hashes. How should "View
  codes" work? (found while planning) → A: Codes are shown once. "View codes" opens how many are left
  and lets the user create new ones.
- Q: Supabase always signs out every other device when a password changes. What happens to the drawn
  "Sign out of all other devices" checkbox? (found while planning) → A: It is not built. Every
  password change signs out the other devices, and the screen says so.
- Q: Should repeated wrong passwords be limited? (found in analysis) → A: Yes, with a short, growing
  delay. Nobody can be locked out of their account by someone else.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Existing users keep their account (Priority: P1)

A person who already uses pwr-bldr logs in after the change with the same email and password, and
finds all their programs, shares, coaching, exercises and history.

**Why this priority**: Losing access or data for current users is the worst possible outcome.
Nothing else can ship until this is safe.

**Independent Test**: Take a copy of a database with active users, deleted users, coaches and
trainees. Run the migration, then log in as each active user with their old password and compare
their data with the copy.

**Acceptance Scenarios**:

1. **Given** an existing user, **When** the migration has run, **Then** they log in with their
   current email and password, without a reset or an email confirmation.
2. **Given** a migrated user, **When** they open the app, **Then** their programs, shares, coaching,
   exercises and history are the same as before.
3. **Given** a user with an open session, **When** the migration has run, **Then** they are asked to
   log in once.
4. **Given** a logically deleted user, **When** the migration has run, **Then** they cannot log in
   and their email cannot be registered again.
5. **Given** a completed migration, **When** it is run again, **Then** no user is duplicated, and a
   password changed since the first run still works.
6. **Given** one user that cannot be moved, **When** the migration runs, **Then** every other user is
   moved, and the report counts moved, already linked and failed users and lists the failed ones.
7. **Given** at least one user not confirmed as moved, **When** removal of the old password data is
   attempted, **Then** nothing is removed.
8. **Given** a migration with failed users, **When** it ends, **Then** the app opens and every moved
   user can log in.
9. **Given** a user that could not be moved, **When** they log in with their right password, **Then**
   they are not let in and are told their account needs attention. **When** the password is wrong,
   **Then** they see the same message as any wrong login.

---

### User Story 2 - Register, log in and stay signed in (Priority: P1)

A person registers with email and password, confirms their email, logs in, uses the app and logs
out. If the session ends while they edit a program, they log in again without losing the draft.

**Why this priority**: Everything behind sign in depends on it.

**Independent Test**: On a fresh setup with no external credentials, register, confirm the email from
the development inbox, log out, log in, and let a session end while editing a program.

**Acceptance Scenarios**:

1. **Given** a fresh development setup with no external accounts, **When** a person registers with a
   new email and a valid password, **Then** a confirmation email is sent and "Check your email" is
   shown, with no access to the app yet.
2. **Given** an email used by any account, deleted ones included, **When** someone registers with it
   in any letter case, **Then** registration is rejected.
3. **Given** a password of 11 characters, or without a number or symbol, or found in a known breach,
   **When** it is used at signup, **Then** it is rejected and the unmet requirement is shown.
4. **Given** the breach check cannot be reached, **When** a password meets the other requirements,
   **Then** it is accepted.
5. **Given** unsaved program changes and an ended session, **When** the user saves and logs in again,
   with a second step if they use one, **Then** the draft is intact and is saved.
6. **Given** an account deleted while a session is open elsewhere, **When** that session makes its
   next request, **Then** it is refused.
7. **Given** no Google or text message credentials, **When** a screen has a button that needs them,
   **Then** the button is disabled with a short explanation and the rest of the app works.
8. **Given** a registration waiting for confirmation, **When** the link in the email is opened,
   **Then** the email is confirmed and the user enters the app.
9. **Given** a registration waiting for confirmation, **When** the person logs in with the right
   password, **Then** they are not let in and can ask for a new confirmation email.

---

### User Story 3 - Recover a forgotten password (Priority: P1)

A person who forgot their password asks for a link by email or a code by text, sets a new password
and continues signed in.

**Why this priority**: There is no recovery today, so a forgotten password means a lost account.

**Independent Test**: Request a link, open it from the development inbox, set a password, and check
the other sessions. Repeat with a used link, an expired link, an unknown email and a text code.

**Acceptance Scenarios**:

1. **Given** the login screen, **When** "Forgot password?" is selected, **Then** a screen asks for an
   email or phone number.
2. **Given** a known and an unknown email, **When** recovery is requested for each, **Then** both get
   the same answer.
3. **Given** an unused link less than 1 hour old, **When** it is opened, **Then** "Set a new
   password" is shown with the time left.
4. **Given** a used or expired link, **When** it is opened, **Then** "This link has expired" is shown
   and a new link or code can be requested there.
5. **Given** recovery by text, **When** the user enters the 6-digit code and a valid new password on
   the same screen, **Then** the password is updated.
6. **Given** a code was just sent, **When** the screen is shown, **Then** a countdown is visible and
   a new code can only be requested when it ends.
7. **Given** a valid new password, **When** the password is updated, **Then** only the current device
   stays signed in, a confirmation email is sent, and the success screen offers
   "Continue to pwr-bldr" and "Review security settings".

---

### User Story 4 - Edit my profile in account settings (Priority: P2)

A user selects their profile in the session bar, opens account settings, and edits their picture,
handle, display name, bio and visibility options.

**Why this priority**: It gives users an identity of their own instead of one taken from the email.
The hub feature needs this data.

**Independent Test**: Open account settings at both widths, change every field, save, and check the
session bar, trainee list and trainee dashboard.

**Acceptance Scenarios**:

1. **Given** any screen with the sidenav, **When** the user selects their profile in the session bar,
   **Then** account settings opens on Profile, with its own sidenav and Profile highlighted.
2. **Given** account settings, **When** "Back to app" is selected, **Then** the program list opens.
3. **Given** account settings on mobile, **When** it is shown, **Then** Profile and Security are tabs
   under the top bar, and the menu button opens the account sidenav as a drawer.
4. **Given** changes to several fields, **When** "Save changes" is selected, **Then** all are stored
   together, or none is if one is invalid.
5. **Given** unsaved changes, picture included, **When** "Cancel" is selected, **Then** the last
   saved values return.
6. **Given** a handle used by another account in different letter case, **When** the user saves it,
   **Then** it is rejected with a message on the field.
7. **Given** a handle changed 10 days ago, **When** the user tries to change it, **Then** it is not
   allowed and the date it becomes possible is shown.
8. **Given** a picture of 200 × 200 px, over 5 MB, or not PNG or JPG, **When** it is chosen, **Then**
   it is rejected with the reason.
9. **Given** a saved handle and picture, **When** the session bar, trainee list or trainee dashboard
   is shown, **Then** it uses them. With no picture, it shows the initials.

---

### User Story 5 - Manage how I sign in (Priority: P2)

A user sees their sign-in methods, changes their password, and links or unlinks Google.

**Why this priority**: Users need to change a password they know, and Google makes signing in faster.

**Independent Test**: Change a password with a right and a wrong current one. With Google
configured, link it, sign in with it, unlink it, and try it with an unlinked account of the same
email.

**Acceptance Scenarios**:

1. **Given** Security, **When** it is shown, **Then** each method shows its status, the one used to
   register is marked "Primary", and the last password change is shown when it is known.
2. **Given** a wrong current password, **When** the user changes their password, **Then** it is
   rejected and the old password still works.
3. **Given** a linked Google account, **When** the user selects "Continue with Google" on the login
   screen, **Then** they are signed in to their account.
4. **Given** an account that has not linked Google, **When** someone signs in with a Google account
   of the same email, **Then** they are not signed in, nothing is linked, and they are told to log in
   with their password and link Google from Security.
5. **Given** only one sign-in method, **When** the user tries to remove it, **Then** it is not
   allowed and the reason is shown.
6. **Given** a Google account that is not linked and whose email belongs to no account, **When** the
   person selects "Continue with Google", **Then** a new account is created with Google as its
   primary method, and they enter the app without a confirmation email.
7. **Given** an account with no password, **When** the user sets one from Security, **Then** they can
   sign in with their email and that password as well.
8. **Given** the app configured with an HTTPS address, **When** a user on another device opens that
   address and signs in with Google, **Then** they return to the same address, signed in.

---

### User Story 6 - Keep my contact details up to date (Priority: P2)

A user changes their email, or adds or changes a phone number, by entering a code sent to the new
address or number.

**Why this priority**: Recovery and text codes only work if the contact details are right.

**Independent Test**: Change the email with a right, a wrong and an expired code, and with an email
used by another account. Repeat for the phone with the text service configured.

**Acceptance Scenarios**:

1. **Given** a new email, **When** the code sent to it has not been entered, **Then** the account
   keeps its current email.
2. **Given** the right code, **When** it is entered, **Then** the email changes everywhere and is the
   one used to log in.
3. **Given** an email of any other account, deleted ones included, **When** the user tries to change
   to it, **Then** the change is rejected.
4. **Given** a confirmed phone number, **When** it is shown anywhere, **Then** only its last 4 digits
   are readable.
5. **Given** a completed email change, **When** it takes effect, **Then** both the old and the new
   address receive a security alert.

---

### User Story 7 - Protect my account with a second step (Priority: P2)

A user sets up an authenticator app, text message, or security key or passkey, and saves recovery
codes. From then on, a second step is asked after the password.

**Why this priority**: It greatly improves account safety, but it is optional and builds on the
stories before it.

**Independent Test**: Set up each method on its own, log out, and log in with it. Then log in with a
recovery code twice, and remove every method.

**Acceptance Scenarios**:

1. **Given** no method, **When** the first one is set up, **Then** 10 recovery codes are created and
   shown.
2. **Given** at least one method, **When** the user enters a right password, **Then** a second step
   is asked, with a choice among their methods and recovery codes, before any data is available.
3. **Given** an unused recovery code, **When** it is used, **Then** the user is signed in and the
   number of codes left goes down by one. **When** it is used again, **Then** it is rejected.
4. **Given** existing codes, **When** the user creates new ones, **Then** 10 new codes are shown and
   the previous ones stop working.
5. **Given** the user adds or removes a method, or creates new recovery codes, **When** they start,
   **Then** they must confirm their identity first. **When** they open "View codes", **Then** they see
   how many are left, never the codes themselves.
6. **Given** a single method, **When** Security is shown, **Then** it recommends at least two.
7. **Given** the last method is removed, **When** the user next logs in, **Then** no second step is
   asked.
8. **Given** a user who lost every method and code, **When** they ask at the second step to remove
   two-factor and open the link sent to their email, **Then** a 7-day wait starts, they are notified
   by email with the removal date and a way to cancel, and they are still not let in.
9. **Given** a removal wait that ended without being cancelled, **When** the user next logs in,
   **Then** no second step is asked, and they have been told by email that two-factor was removed.
10. **Given** a removal wait in progress, **When** it is cancelled from the email or from Security,
    **Then** two-factor stays as it was.

---

### User Story 8 - Delete my account (Priority: P2)

A user closes their account from the danger zone. Coached programs end up with the right person and
nobody loses their training data.

**Why this priority**: Users must be able to leave. A mistake here would affect other people's
programs.

**Independent Test**: Delete a coach with two trainees, and a trainee with a coach. Check who owns
each copy, who can open it, and that login and registration with those emails are rejected.

**Acceptance Scenarios**:

1. **Given** the danger zone, **When** "Delete account" is selected, **Then** a dialog explains the
   result and asks for the password, or for Google when there is no password.
2. **Given** a wrong password, **When** the user confirms, **Then** nothing is deleted.
3. **Given** a confirmed deletion, **When** it completes, **Then** the user is signed out on every
   device, cannot log in again, and all their data is still stored.
4. **Given** a coach with several trainees, **When** the coach deletes their account, **Then** every
   trainee owns their copy. If one transfer fails, nothing changes, including the account.
5. **Given** a trainee with a coach, **When** the trainee deletes their account, **Then** the copy is
   the trainee's, and the coach can open it read only with the deleted trainee notice.
6. **Given** a program shared with full or view and copy permissions, **When** its owner deletes their
   account, **Then** the people it was shared with open it with the same permissions as before, and
   none of them can change who it is shared with.

---

### User Story 9 - See the shape of a screen while it loads (Priority: P3)

While data loads, every screen and dialog shows its layout with placeholder blocks instead of the
"Loading…" text.

**Why this priority**: It improves how fast and stable the app feels, but no task depends on it.

**Independent Test**: Hold back the data of each listed screen and compare it with its frame at both
widths. Then let the request fail.

**Acceptance Scenarios**:

1. **Given** a listed screen or dialog, **When** its data has not arrived, **Then** its skeleton is
   shown, and everything that needs no data is already drawn.
2. **Given** the session is being checked on an authenticated screen, **When** the app opens, **Then**
   the app layout is shown with blocks in place of user data.
3. **Given** login, signup or password reset, **When** the session is being checked, **Then** the app
   layout is not shown.
4. **Given** reduced motion is on, **When** blocks are shown, **Then** they stay still.
5. **Given** a request fails, **When** the failure arrives, **Then** the existing error message
   replaces the skeleton.

### Edge Cases

**Migration and handles**

- Two existing users would get the same handle: the oldest account keeps it, the others get the
  lowest free number at the end. The number must not collide with another existing handle.
- Two existing accounts have emails that differ only in letter case: both are reported as failed for
  a person to resolve, never merged.
- A user that could not be moved asks for password recovery: the answer is the same as for any other
  and nothing is sent.
- The migration stops halfway: running it again completes the remaining users.
- Two users save the same free handle at the same moment: one gets it, the other sees that it is
  taken.
- Saving the profile without changing the handle does not start a new 30-day wait, and works even if
  the handle came from an email and would not be allowed as a new choice.

**Signing in and recovery**

- A registration is never confirmed: it does not reserve the email. Registering again with that
  email, or continuing with a Google account that has it, replaces the unconfirmed registration.
- A confirmation link is used, expired or replaced by a newer one: the user is told so and can ask
  for a new one.
- A new Google user's email belongs to a deleted account: no account is created and they are told the
  email cannot be used.
- A user with no password asks for password recovery: the link or code works as for anyone else, and
  the new password is added as a sign-in method.
- Recovery is requested for a deleted account: the answer is the same as for any other and nothing
  is sent.
- A code by text is requested by typing an email: the screen does not show any digits of the phone,
  because that would reveal that the account exists.
- A user with a second step recovers their password: the second step is still asked before the new
  password is stored.
- A newer recovery link or code is requested: the previous one stops working.
- Wrong codes are entered repeatedly: attempts are limited and the user is told to wait or request a
  new code.
- The user cancels or fails on Google's side: they return to the screen they came from with a
  message, still signed out or unlinked.
- The Google account is already linked to another user: linking is rejected.
- A user whose only method is Google has their session end while editing: signing in again with Google
  must also keep the draft.
- A security alert cannot be sent: the change it reports still stands, and the failure is logged.
- Sending an email or text fails: the user sees a friendly message and can try again. On the recovery
  screen the message does not reveal whether the account exists.
- Someone asks to add a phone number and never confirms it: until they do, another account may be
  unable to confirm that number, and sees the same message as for a wrong or expired code. This is an
  accepted limit of Supabase Auth v2.200.0 (research R1).

**Second step**

- Text message is chosen as second step without a phone number: the user is asked to add and confirm
  one first.
- The phone number changes while text message is a second step: codes go to the new number after it
  is confirmed.
- The device or browser does not support passkeys: the option explains it and the other methods stay
  available.
- All recovery codes are used: Security shows 0 left and offers to create new ones.
- The user finds a method or code during the removal wait: they can sign in with it as usual, and
  Security shows the pending removal with its date and a cancel option.
- Removal is requested again during the wait: the date does not change and no second wait starts.
- The account is deleted during the removal wait: the pending removal is dropped.

**Account deletion**

- The user is both a coach and a trainee: both rules apply in the same operation.
- A trainee already deleted their account and later the coach deletes theirs: the copy stays with the
  trainee.
- A coach is editing a copy at the moment the trainee deletes their account: the coach's next save is
  refused and the read only copy is shown.

**Loading**

- A screen refreshes data it already shows: the data stays, the skeleton is only for a first load.
- Long handles, names and emails are cut off as drawn, with the full text available, and never push
  controls off the screen.

## Requirements *(mandatory)*

### Functional Requirements

**Loading skeletons**

- **FR-001**: Every screen and dialog that waits for data MUST show a loading skeleton in place of
  the "Loading…" text, matching the frames in Design Reference.
- **FR-002**: One block MUST stand in for one whole section, card or row, with no inner detail. All
  blocks MUST pulse together, and stay still when the user has reduced motion on.
- **FR-003**: Navigation, page titles, labels and buttons that need no data MUST be drawn from the
  start.
- **FR-004**: The session check MUST show the app layout with blocks in place of user data. Login,
  signup and password reset MUST NOT show it.
- **FR-005**: The loading region MUST be announced as busy, and blocks MUST be hidden from screen
  readers.
- **FR-006**: When loading fails, the existing error message MUST replace the skeleton.
- **FR-007**: The progress dashboard skeleton (own progress and coach view) MUST look the same as
  today. Its block becomes the single shared skeleton component.

**Account settings navigation**

- **FR-008**: Users MUST be able to open account settings by selecting their profile in the session
  bar.
- **FR-009**: Account settings MUST have its own sidenav with "Back to app", Profile, Security, and
  the same session bar with Log out. The current section MUST be highlighted.
- **FR-010**: "Back to app" MUST open the program list.
- **FR-011**: On mobile, the sections MUST be tabs under the top bar, and the menu button MUST open
  the account sidenav as a drawer.

**Profile**

- **FR-012**: Every user MUST have a profile with picture, handle, display name and bio, created with
  the account.
- **FR-013**: The picture MUST be PNG or JPG, at least 256 × 256 px and up to 5 MB. Users MUST be able
  to upload, replace and remove it. Initials MUST be shown when there is none.
- **FR-014**: Pictures MUST be stored in the server's `/uploads` directory, like exercise images.
- **FR-015**: Handles MUST be unique ignoring letter case, across all accounts, deleted ones included.
- **FR-016**: Users MUST be able to change their handle once every 30 days. The handle given by the
  system does not count as a change. A new handle MUST have 3 to 30 characters, using only letters,
  numbers, dots, underscores and hyphens.
- **FR-017**: Existing users MUST receive the part of their email before the @ as handle. On a
  collision, the oldest account keeps it and the others get a number at the end. New accounts MUST
  get their first handle by the same rule. Handles created from an email MUST be kept as they are,
  even outside the limits of FR-016, until the user changes them.
- **FR-018**: The handle and picture MUST replace the ones calculated from the email in the session
  bar, trainee list and trainee dashboard.
- **FR-019**: The bio MUST be optional, limited to 160 characters, with a visible counter.
- **FR-020**: Users MUST be able to turn "Show coaching reviews", "Feature public Hub programs" and
  "Accept new trainees" on or off. This feature only stores them.
- **FR-021**: "Save changes" MUST store every profile change at once or none. "Cancel" MUST restore
  the last saved values.
- **FR-022**: "View public profile" MUST lead to the user's public profile address. The page itself
  is built by the hub feature.

**Authentication**

- **FR-023**: Supabase Auth MUST replace the current system for registration, login, sessions,
  password recovery and two-factor authentication.
- **FR-024**: Email and password MUST be enabled by default and work with no external account or
  configuration.
- **FR-025**: Supabase Auth, and an inbox to read the emails it sends, MUST run inside the same Docker
  Compose setup (R-01). Using a hosted Supabase project MUST only require configuration.
- **FR-026**: When Google or text message credentials are not configured, every button that needs
  them MUST be disabled with a short explanation, and the rest of the app MUST keep working.
- **FR-089**: The public address of the app MUST be configurable, and MUST be `http://localhost:5173`
  when nothing is configured. Google sign-in, links in emails and passkeys MUST use that one address,
  so that the app can be used from another device. An address other than localhost MUST be HTTPS;
  with any other, the app MUST refuse to start and say why.
- **FR-027**: Supabase MUST only be used for authentication. Programs, permissions, profiles and files
  MUST stay in the current API, database and `/uploads`.
- **FR-028**: Every request for protected data MUST have its session verified, and MUST be refused if
  the account is deleted or a required second step is missing.
- **FR-029**: When a session ends while editing, the user MUST be able to sign in again by any of
  their methods, second step included, without losing the draft.
- **FR-030**: Registration MUST be rejected for the email of any account, deleted ones included,
  ignoring letter case (R-14).
- **FR-031**: After registering with email and password, the user MUST confirm their email with a link
  sent to it before entering the app. Until then, no protected data may be available. The user MUST
  be able to ask for a new link after a visible countdown. An unconfirmed registration MUST NOT
  reserve the email.

**Passwords**

- **FR-032**: New passwords MUST have at least 12 characters, include a number or symbol, and not be
  found in known data breaches. This applies to signup, change password and recovery.
- **FR-033**: When the breach check cannot be reached, the password MUST be accepted if it meets the
  other requirements. The check MUST NOT send the password outside the system.
- **FR-034**: Existing passwords that do not meet the requirements MUST keep working until changed.
- **FR-035**: The new password fields MUST show each requirement and whether it is met, as drawn.

- **FR-086**: After repeated wrong passwords, each new attempt MUST wait a short time that grows up to a
  fixed maximum. It MUST never block the account, MUST NOT slow down a person who logs in from
  another place, and MUST behave the same for emails with no account.

**Migration of existing users**

- **FR-036**: All existing users MUST be moved to Supabase Auth and linked to their current account by
  email, ignoring letter case. Current user ids MUST NOT change.
- **FR-037**: Every user MUST keep their programs, shares, coaching, exercises, history and current
  password.
- **FR-038**: Migrated emails MUST count as confirmed.
- **FR-039**: Logically deleted users MUST also be moved, blocked from logging in, with their email
  reserved.
- **FR-040**: Sessions open before the migration MUST end.
- **FR-041**: The migration MUST be safe to run again. It MUST NOT duplicate a user or overwrite a
  password changed after it.
- **FR-042**: A failure in one user MUST NOT stop the others. At the end, the migration MUST report
  how many users were moved, already linked and failed, and list the failed ones.
- **FR-043**: Old password hashes MUST only be removed after every user is confirmed as moved.
- **FR-084**: Failed users MUST NOT keep the app from opening for the others. A failed user MUST NOT be
  able to log in until a later run moves them. They MUST be told that their account needs attention,
  only after entering their right password. Their data MUST stay unchanged and their email reserved.

**Sign-in methods**

- **FR-044**: Security MUST show the user's sign-in methods, their status, and which one is primary,
  meaning the one used to register.
- **FR-045**: Email and password MUST show when the password was last changed, or no date when it is
  unknown.
- **FR-046**: "Change password" MUST require the current password. Users with no password MUST be able
  to set one from Security after confirming their identity with Google.
- **FR-047**: Users MUST be able to link and unlink a Google account, and sign in with a linked one
  from "Continue with Google" on the login screen.
- **FR-048**: The last remaining sign-in method MUST NOT be removable.
- **FR-049**: A Google sign-in MUST NOT be joined automatically to an account with the same email. The
  user MUST be told to log in with their password and link Google from Security.
- **FR-050**: When a Google account is not linked to any user and its email belongs to no account,
  "Continue with Google" MUST create a new account with Google as its primary method. Its email MUST
  count as confirmed. R-14 applies as in any registration.

**Contact details**

- **FR-051**: Users MUST be able to change their email. It MUST only change after the code sent to the
  new address is entered, and MUST be rejected if it belongs to any other account, deleted ones
  included.
- **FR-052**: Users MUST be able to add or change an optional phone number, confirmed with a code sent
  by text. A confirmed number MUST belong to one account only.
- **FR-053**: Phone numbers MUST always be shown masked except for the last 4 digits.
- **FR-087**: Changing the email or phone number, and linking or unlinking Google, MUST ask the user to confirm
  their identity again.
- **FR-054**: Contact details MUST NOT be shown on, or sent with, the public profile.

**Security alerts**

- **FR-082**: The user MUST receive an email alert after each of these changes: password changed, set
  or recovered, email changed, phone added or changed, Google linked or unlinked, two-factor method
  added or removed, and account deleted. An email change MUST alert both the old and the new address.
- **FR-083**: An alert MUST say what changed and when, and what to do if it was not the user. It MUST
  NOT contain passwords, codes or the full phone number. The confirmation email of FR-068 is the
  alert for a recovered password, so only one is sent.

**Two-factor authentication**

- **FR-055**: Two-factor MUST be optional. When at least one method is enabled, a second step MUST be
  asked after the password and after a Google sign-in.
- **FR-056**: The methods MUST be authenticator app with 6-digit codes, text message, and security key
  or passkey. Each MUST be set up and removed on its own.
- **FR-057**: Setting up a method MUST only finish after the user proves it works.
- **FR-088**: Enabling the first method signs out all other devices. The set up dialog MUST say so
  before the user starts.
- **FR-058**: Enabling the first method MUST create 10 single-use recovery codes. The codes
  MUST be shown only once, when created, with a way to copy or download them. Users MUST be able to
  see how many are left and create new ones, which cancels the previous ones.
- **FR-059**: Security MUST recommend having at least two methods.
- **FR-060**: Adding or removing a method, and creating recovery codes, MUST ask the user to confirm
  their identity again.
- **FR-079**: Users who lost every method and code MUST be able to request the removal of two-factor
  from the second step, which is only reached after a right password, a Google sign-in or a recovery
  link or code. The request MUST be confirmed with a link sent to the account's email, which works
  once and expires after 1 hour.
- **FR-080**: Confirming the request MUST start a 7-day wait. Two-factor MUST keep protecting the
  account until it ends, and then every method and recovery code MUST be removed.
- **FR-081**: The user MUST be notified by email when the wait starts and when two-factor is removed.
  They MUST be able to cancel during the wait, from the first email or from Security.

**Password recovery**

- **FR-061**: The login screen MUST have a "Forgot password?" link to a screen that asks for an email
  or phone number.
- **FR-062**: The answer MUST be the same whether or not the account exists. Neither its content nor
  any later screen may reveal it.
- **FR-063**: By email, the user MUST get a link that opens "Set a new password". By text, the user
  MUST enter a 6-digit code and the new password on the same screen.
- **FR-064**: Links and codes MUST work once and expire after 1 hour. An expired or used link MUST
  show "This link has expired", where a new link or code can be requested.
- **FR-065**: A new code MUST only be available after a visible countdown.
- **FR-066**: Every password change, by recovery or from Security, MUST sign out all other devices.
  The screen MUST say so before the change.
- **FR-067**: If the account has a second step, it MUST be passed before the new password is stored.
- **FR-068**: After the update the user MUST stay signed in, receive a confirmation email, and see the
  success screen with "Continue to pwr-bldr" and "Review security settings".
- **FR-069**: Repeated wrong codes and repeated requests MUST be limited, for recovery, contact
  details and the second step. In recovery, reaching a limit MUST NOT reveal whether an account exists
  or that an email and a phone number belong to the same one.

**Account deletion**

- **FR-070**: Users MUST be able to delete their account from the danger zone, after a dialog that
  asks for their password, or their Google account if they have no password.
- **FR-071**: Deletion MUST be logical (R-10). The user MUST be signed out everywhere and unable to
  log in again.
- **FR-072**: Coaching MUST be settled in the same operation as the deletion, all or nothing:
  - A coach's deletion makes each trainee the owner of their coached copy (R-09).
  - A trainee's deletion ends coaching and makes the copy theirs. The coach MUST still see it, read
    only, with the existing deleted trainee notice (R-13).
- **FR-085**: Programs the deleted user had shared outside coaching MUST stay available to the same
  people with the same permissions. They MUST still belong to the closed account, and nobody may
  change who they are shared with.
- **FR-073**: The danger zone description MUST read: "Close your account and hide your profile and
  reviews. Trainees keep their programs, and your public programs stay on the Hub."
- **FR-074**: Public programs MUST stay in the Hub when their owner deletes their account.

**Design and visual check**

- **FR-075**: The screens in Design Reference MUST match their frames, with only the differences the
  design owner accepted. `apps/web/tests/visual/accepted.008.json` is the complete list; Design
  Reference names those that change the scope.
- **FR-076**: The visual check MUST follow the procedure of feature 007 (its FR-047 to FR-053): built
  first and failing, run inside Docker Compose, targets taken from the design file, drawn data as
  seed, and a final side by side review by the design owner.
- **FR-077**: Undrawn surfaces MUST be captured at both widths and reviewed by eye.

**Out of scope (MUST NOT be built)**

- **FR-078**: Billing (plans, payment methods, invoices and its skeleton), the workspace switcher, the
  public profile page and its skeleton, the Hub link, sign-in methods other than email and password
  and Google, and moving programs, permissions or files to Supabase.

### Key Entities

- **Account**: A person's identity in pwr-bldr. Keeps its current id and owns programs, shares and
  exercises. Has an email, an optional phone number, and a deleted date when closed.
- **Profile**: The public side of an account: picture, handle, date of the last handle change, display
  name, bio, and three on/off options. One per account.
- **Sign-in method**: Email and password, or a linked Google account. An account has at least one, and
  exactly one is primary.
- **Two-factor method**: Authenticator app, text message, or security key or passkey, enabled by the
  user as a second step.
- **Recovery code**: One of 10 single-use codes that replace a second step. Belongs to a set that is
  cancelled when a new one is created.
- **Two-factor removal request**: A confirmed request, at most one pending per account, with the date
  two-factor will be removed. It ends by being completed or cancelled.
- **Password recovery request**: A link or 6-digit code, for one account, usable once within 1 hour.
- **Session**: A signed-in device. Ends by log out, expiry, sign out of all other devices, migration
  or account deletion.
- **Migration report**: Counts of users moved, already linked and failed, with the list of failures.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of active users reported as moved can log in with their existing password, with
  their programs, shares, coaching, exercises and history unchanged.
- **SC-002**: Running the migration twice gives the same users as running it once, with 0 duplicates
  and 0 overwritten passwords.
- **SC-003**: A new developer can start the project, register and recover a password with one command
  and no external account.
- **SC-004**: A user can recover a forgotten password in under 3 minutes, from "Forgot password?" to
  being signed in.
- **SC-005**: A user can set up an authenticator app and save their recovery codes in under 3 minutes.
- **SC-006**: In access tests, 0 requests succeed with a deleted account, an ended session, or a
  missing second step.
- **SC-007**: In recovery tests, the answers for existing, unknown and deleted accounts show no
  visible difference.
- **SC-008**: After any account deletion, 100% of coached copies have the correct owner and no stored
  data is lost.
- **SC-009**: 0 program drafts are lost when a session ends and the user signs in again.
- **SC-010**: No "Loading…" text remains on any screen or dialog.
- **SC-011**: All listed frames are compared, with 0 differences that are neither fixed nor recorded
  as accepted, and the design owner accepts every new screen.
- **SC-012**: Every task possible before this feature can still be done after it.

## Assumptions

**Decisions taken where the description was silent**

- A handle that is given up can be taken by someone else at once.
- The first handle shows the part of the email before the @ to other users. This is accepted and is
  not a contact detail under FR-054, because the domain is never shown. Users can change it at once,
  since the first handle does not count as a change (FR-016).
- New passwords can have up to 72 bytes, the limit of Supabase. Longer existing ones keep working.
- Display name is optional, up to 50 characters. When empty, the handle is shown in its place.
- The three profile options start on, except "Accept new trainees", which starts off so nobody is
  offered as a coach without choosing it.
- An email left behind by an email change can be used again. R-14 reserves the current email of every
  account.
- The phone number of a deleted account stays reserved, like its email.
- Confirmation links work once and expire after 1 hour, like recovery links.
- If the primary sign-in method is removed, the remaining one becomes primary.
- Users confirm their identity with their password, or with Google if they have no password.
- When the last two-factor method is removed, its recovery codes are cancelled.
- The countdown for a new code is 60 seconds. Codes for email and phone changes also expire after 1
  hour.
- Sessions last as long as today: 7 days since the last use.
- A deleted trainee stays in their coach's trainee list, with their dashboard read only, as feature
  007 defines.
- The coach and trainee shown inside program screens keep today's email, because only the session bar,
  trainee list and trainee dashboard are in scope for the new handle.

**Dependencies**

- **Constitution**: v3.1.0 sets Supabase Auth as the authentication system and extends R-14 to
  Google sign-in and email changes (first drafted as v1.5.0, renumbered at the merge with `main`).
- **Supabase support**: checked while planning against Supabase Auth v2.200.0. Passkeys and recovery
  codes are supported. The two differences found are recorded in Clarifications (2026-12-24).
- **Password format**: Supabase accepts the format of the passwords already stored, which is what lets
  users keep them.
- **Hub feature** (009): this feature owns profile data, the shared skeleton component, the account
  sidenav, account deletion and database migration `0007`. The hub owns the Hub link, the public
  profile, program visibility, tags and ratings, and migration `0008`. The hub's first part, with
  public programs and `FORMER_COACH`, was merged first. Its public profile page follows this feature,
  so until then "View public profile" leads to a page that does not exist yet.
- A user who deletes their account cannot recover it by themselves.
