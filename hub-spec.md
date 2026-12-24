## Main Features

### 1. Public profile
- Every user must have a public profile at `/@handle`, visible to any user with an active session. Visitors without a session are sent to login, and then back to the profile.
- The header shows the picture (or initials), display name, handle, bio, number of public programs and the month they joined.
- Users with at least one active trainee also show the "Coach" tag and their number of active trainees.
- The email, phone number and private programs must never be shown.
- "Share profile" copies the link of the profile.
- The profile of a deleted account shows as not found.
- The profile data and its settings are edited in the account settings, defined in `auth-spec.md`.

### 2. Featured programs
- The profile lists up to 6 of the user's public programs, most copied first, with the same card as the Hub but without the author.
- "See all on the Hub" opens the Hub showing only the programs of that user, with a visible way to remove that filter.
- The section is hidden when "Feature public Hub programs" is off or there are no public programs.

### 3. Coaching reviews
- The profile of a coach shows their average rating, number of reviews, the breakdown from 5 to 1 stars, and the written reviews.
- The first 4 reviews are shown, and "See all reviews" shows the rest on the same page.
- Each review shows the trainee's handle, stars, text, date, how long they were coached and the program.
- Only trainees coached for 4 weeks or more can leave a review, also after coaching ends. Each trainee has one review per coach, and can edit or remove it.
- A review needs 1 to 5 stars, the text is optional with a maximum of 500 characters.
- Trainees write it from a "Leave a review" button on the coach's profile, only shown to those who can.
- The rating and reviews are hidden when "Show coaching reviews" is off.
- Reviews written by deleted accounts are hidden and don't count.

### 4. Request coaching
- The profile shows a "Request coaching" button when "Accept new trainees" is on. It is never shown on your own profile, nor to users already coached by that coach.
- A user can only have one pending request per coach, the button then shows "Request sent" and lets them cancel it.
- The coach sees the pending requests at the top of the Trainees screen, and can accept or decline each one. The "Trainees" link is also shown to users with pending requests.
- Accepting asks the coach to choose one of their programs, and shares it with trainee permissions as it works today.

### 5. Program visibility
- Every program is either private or public. All existing and new programs, copies included, start as private.
- The visibility is changed from the "Visibility" select in the program's edit mode, and is applied with "Save changes".
- Only the owner can see and use the select. Users with full permissions edit the rest of the program, but the API must reject their visibility changes.
- Outside edit mode, everyone sees the visibility as a "Public" or "Private" tag next to the program name.
- A private program can only be opened by its owner and the people it is shared with.
- A public program can be viewed, rated and copied by any user with an active session, without being able to edit it.
- Visitors of a public program see the plan only, never the owner's training data:
  - Every set is shown as Pending, with the done fields, set notes and failure reasons empty.
  - The 1RMs are empty, the exercises are still listed.
  - Values calculated from a 1RM (weight, percentage or RPE) are also empty, since they would reveal it. Values typed by the author are shown.
  - Block notes are part of the plan and are shown.
- The API must leave this data out of the response, hiding it in the screen is not enough.
- The owner and the people the program is shared with keep seeing what they see today.
- Making a public program private asks for confirmation with the drawn dialog, which shows the number of copies already made. Those copies stay with their owners. The ratings are kept, and return if it is made public again.
- A coached copy can't be made public while coaching is active, since it holds the trainee's data.
- A user can't publish a program identical to another one they already have public, and must be told so. Name, structure and content count for this, but not visibility, tags or description.
- Visitors can open the details and images of the custom exercises used in a public program.

### 6. Copying programs
- A public program can be copied by anyone. A private program can only be copied by its owner.
- A trainee can't copy a private program while being coached. The program shows the notice "Copying is off while you are coached".
- When coaching ends the trainee becomes the owner of the copy, so they can edit, share and copy it even though it is private. The notice "Coaching ended. This program is yours now." is shown until dismissed.
- Coaching ends when:
  - The coach ends coaching.
  - The trainee ends coaching.
  - The coach deletes their account.
  - The trainee deletes their account.
- The trainee can now end coaching from their program, with a confirmation dialog. Before this only the coach could.
- When the coach or the trainee ends coaching, the coach loses access to the copy. When the trainee deletes their account, the coach can still see it, read only and without copying, with the existing deleted trainee notice.
- People with a private program shared as "Full permissions" or "View and copy only" can't copy it, and see the notice "Copying is off". They can copy it if it is public.
- The copy belongs to the person who made it with full permissions, starts private, with its sets as Pending, no ratings and 0 copies. It keeps the description and tags.
- When someone other than the owner makes the copy, its 1RMs and the values calculated from them are empty, and are calculated again when the new owner adds their own 1RMs. The owner's own copies keep their 1RMs, as today.
- The API must enforce these rules, hiding the button is not enough.
- Since every existing program starts as private, people with "View and copy only" lose the option to copy it until the owner makes it public. This is intended.

### 7. Program ratings
- Any user except the owner can rate a public program from 1 to 5 stars, with one rating per user that can be changed or removed.
- The program shows its average with one decimal, number of ratings and number of copies. Without ratings it shows "No ratings yet".
- The copy count only includes copies made by other users, not the owner's own copies nor the ones created for trainees.
- In private programs only the owner sees the ratings and copies.

### 8. Hub
- Users must be able to open the Hub from a "Hub" link in the sidenav, between Programs and Progress.
- The Hub lists the public programs of all users, including their own.
- Each card shows the name, description, first two tags and how many more there are, average stars, number of copies, weeks, training days per week and the author's handle.
- Selecting the card opens the program, and selecting the author opens their public profile.
- When the training days change between weeks, the highest number is shown.
- The header shows the total of public programs, or the matching ones out of the total when filtering ("4 of 214 public programs").
- The search bar only searches by program name, ignoring upper and lower case.
- The list can be sorted by Popularity (number of copies), Stars (average rating) or Name. Popularity is the default.
- Popularity and Stars go from highest to lowest, Name from A to Z. Programs without ratings go last in Stars. Ties are solved by number of copies, then by name.
- Search, tags and sorting work together, and are kept when going back to the Hub from a program.
- Results load in groups of 8 with a "Load more" button.
- When nothing matches, show "No programs match" with a "Clear filters" button.
- Public programs of deleted accounts stay in the Hub with their author's handle, without a link to the profile.

### 9. Tag filter
- The user can filter the Hub by one or more tags, showing only the programs that have all of them.
- While typing, it suggests the tags used by public programs. Only existing tags can be added to the filter.

### 10. Program tags
- A program can have up to 5 tags, optional. They are added and removed in edit mode by users with owner or full permissions.
- Tags are added with Enter, a comma or by selecting a suggestion. When there is no exact match, a "Create" option is shown.
- Suggestions only come from tags of public programs, so tags of private programs are never revealed.
- Tags are the same regardless of upper and lower case, and can't be repeated in a program. They have a maximum of 24 characters.
- With 5 tags the field stops accepting more and shows "5 of 5 tags. Remove one to add another."
- Outside edit mode the tags are shown under the program name.

### 11. Program description
- Hub cards show a short description, but programs don't have one yet. An optional description of up to 160 characters is added, editable in edit mode by users with owner or full permissions.
- Programs without a description show the card without that line.

### 12. Loading and mobile
- The public profile must show the drawn loading skeletons. The Hub has no loading frame, it uses one block per card following the "Loading states" guidelines.
- The Hub, public profile and program changes must be usable on mobile, as drawn.

### 13. UI design
- The design file `pwr-bldr-ux.figcraft` defines how the new screens look, using the constitution's Design System.
- The new screens must match these frames:

| Screen | Frames | Page |
|---|---|---|
| Hub | Hub, Hub · Filtered by tags, Hub · Tag menu open, Hub · No results, Hub · Mobile, Hub · Filtered by tags · Mobile | Hub |
| Public profile | Profile · Public view, and Mobile | Profile · Public view |
| Public profile loading | Loading · Public profile, and Mobile | Loading states |
| Visibility, rating and copying | Program visibility, rating and copying — states | Programs |
| Program tags | Program tags — edit states | Programs |
| Program screens | Program editor, Program Trainee View Mode, Program View and Copy Mode, each with Mobile | Programs |
| Dialogs | Dialog · Make program private, Dialog · End coaching | Programs |
| Sidenav with Hub link | Sidenav — states, Nav drawer · Mobile | Programs |

- Accepted differences: the workspace switcher is not built, and the Visibility select drawn in the owner's view mode is only built in edit mode. The statuses, done values, set notes and 1RMs drawn in "Program View and Copy Mode" are empty for visitors.
- Not drawn, to be composed from the existing components and reviewed by eye: the description field, writing a review, the coaching requests, the trainee's "End coaching" button and dialog, the Hub filtered by user, and the profile of a user who doesn't coach.
- Follow the same visual check procedure as the 007 spec (`specs/007-trainee-progress-dashboard`).

### 14. Working in parallel with the auth spec
- `auth-spec.md` owns the user's profile data (picture, handle, display name, bio and the three switches), the shared skeleton component, the account sidenav, account deletion and database migration `0007`. This spec uses `0008`.
- Visibility, copying, tags, ratings and the Hub list don't depend on it and can be built first, using the current handle calculated from the email.
- The public profile, reviews and coaching requests go last, after `auth-spec.md` is merged.

### 15. Constitution changes needed before planning
- R-06: "View and copy only" and full permissions no longer allow copying a private program.
- R-07: a "published hub program" is a program with public visibility.
- R-09 and R-13: state that the trainee can also end coaching, and that a trainee's account deletion ends coaching while the coach keeps read only access.

### 16. Assumptions to confirm
- Public means visible to users with an active session, not to the whole internet.

### MUST not build this iteration (Non-Goals)
- No comments, followers, messages or notifications.
- No filters other than search, tags and the user filter of section 2.
- No written reviews for programs, only stars.
- No reporting or moderation of programs, tags or reviews.
- No workspace switcher.
- No profile settings, they are built in `auth-spec.md`.
