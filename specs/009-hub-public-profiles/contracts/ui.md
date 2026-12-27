# UI Contract: Hub, Visibility and Profiles

Values come from the design file. Node ids are in `pwr-bldr-ux.figcraft`.

## Program header, by role

| Role | Under the name | Actions |
|---|---|---|
| Owner, viewing | visibility tag, stats, tags, description | Share, Copy to my programs, Edit |
| Owner, editing | stats, tag field, description field, Visibility select | Day labels, Discard, Save changes |
| Full, viewing | tag, stats if public, tags, description | Rate and Copy if public, Edit |
| Full, editing | as the owner, without the select | as the owner |
| View and copy | tag, stats if public, tags, description | Rate and Copy if public |
| Trainee | tag, tags, description | End coaching |
| Former coach | tag, tags, description, deleted-trainee notice | none |
| Visitor | tag, stats, tags, description | Rate, Copy to my programs |

Notices, under the header: "Copying is off" (Full, View and copy, private), "Copying is off while you
are coached" (Trainee), "Coaching ended. This program is yours now." (new owner, dismissible).

- The Public option is disabled on a coached copy, with "End coaching to make it public."
- Saving public → private opens "Make <name> private?" (16764). Cancel keeps the draft.
- `ALREADY_PUBLISHED` and `COACHING_ACTIVE` appear as a message and keep the draft. Only
  `PROGRAM_CHANGED` opens "Program changed elsewhere".
- The share dialog's "View and copy only" hint becomes "They can view this program. They can copy it
  only while it is public."

## Components

| Component | Design node | Used in |
|---|---|---|
| Visibility tag, Program tag | 9031, 16845 | header, cards |
| Program stats | 16189 | header |
| Visibility select and menu | 16200, 16215, 16246 | header, editing |
| Rating input, Rate menu | 16224, 16267 | header, review form |
| Notice | 16177 | header |
| Tag input, Tag menu | 17126, 17165 | header, Hub |
| Sort control | 17208 | Hub |
| Program card | 9043 | Hub, profile |
| Rating, Review card | 9032, 9060 | profile |

Keyboard: the rating input is a radio group (arrows move, Enter or Space picks). Tag fields are
comboboxes: arrows move, Enter picks, Backspace in an empty field removes the last tag, Escape closes.

## Screens

- **`/hub`**: state in the address (research R10). Typing waits 300 ms before searching.
- **`/@handle`**: sections in drawn order; absent sections leave no gap.
- **`/trainees`**: "Coaching requests" above the list. With requests and no trainees, only that section
  is shown, without the redirect of 007 FR-037.
- **Sidenav**: Hub between Programs and Progress. Trainees when the user coaches or has requests.

## Visual check (009 suite)

| Frame | Node | Story |
|---|---|---|
| Hub, Filtered by tags, Tag menu open, No results | 17349, 18135, 18427, 18614 | 3, 4 |
| Hub · Mobile, Filtered by tags · Mobile | 17499, 18801 | 3, 4 |
| Program visibility, rating and copying — states | 16391 | 1, 2, 5, 6 |
| Program tags — edit states | 19103 | 4 |
| Program editor, Trainee View Mode, View and Copy Mode | 406, 1031, 2757 | 1 to 6 |
| The same, Mobile | 3739, 4393, 4924 | 1 to 6 |
| Dialog · Make program private, Dialog · End coaching | 16764, 16801 | 1, 6 |
| Sidenav — states, Nav drawer · Mobile | 7506, 7465 | 3 |
| Profile · Public view, and Mobile | 10070, 10377 | 7, 8, 9 |
| Loading · Public profile, and Mobile | 14582, 14900 | 7 |

**Accepted by the spec**: no workspace switcher; no Visibility select in view mode, with the tag
instead; empty training data and 1RMs for visitors; "End coaching" on the trainee's screen, which is
specified but not drawn; the description line in the program header, likewise.

**Accepted by the design owner (2026-12-27)**: the "states" frame draws seven headers on one sheet, so each is
compared on its own.

**Coach's name** (FR-035a): the "Coached by" eyebrow, the trainee's "End coaching" dialog and the
coaching ended notice show the coach's display name, or their handle without one, never their email.

**By eye** (FR-071): description field, review form, requests and accept dialog, trainee's end
coaching dialog, Hub by user, profile of a user who does not coach, Hub loading, errors.
