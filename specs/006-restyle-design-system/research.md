# Research: Restyle All Screens

## R1. How big is the gap today?

The current working copy was run with a temporary database and compared with the frames on
2026-12-19. The difference is in the code itself, not only in older running containers.

| Area | Today | Frames |
|---|---|---|
| Week | open header with an underline | bordered card containing its days |
| Day | left rail, no card | bordered card containing its blocks |
| Block | bordered card | no card, header with accent bar |
| Exercise header | name and summary on two lines | one line, mono summary |
| Set table | wider than the card at 1440 px; last columns cut off | fixed widths that fit 1180 px |
| Set cells | "Done" placeholders, "1RM missing / Set 1RM / Auto" stacked, "@7" | one value per cell |
| 1RM panel | text rows with "Set" buttons | pills with mono value; "Add lift" in the header |
| Title while editing | boxed input | plain heading |
| Unit selectors | label outside the select | label inside one pill |
| Ghost actions | white text or filled | primary-coloured text |
| Delete week/day/program | red filled icon button | muted icon button |
| Add block | full-width bar "Add new block" | small button "Add block" |
| Coach notes | half width; no read-only panel | full width; accent-bar panel when read only |
| Top bar mark | thin bar | 20 px square |
| Mobile list | table that scrolls sideways | stacked cards, full-width filter and search |
| Mobile program | headers wrap into 3 lines | compact icon actions, one header row |
| Column menu | opens far from its button; pencil and per-row labels | under the button, two columns |
| Dialogs | details, create and new program differ in order, headings and controls | as drawn |

## R2. How to prove fidelity

**Decision**: measure the running app. A script seeds the data shown in the frames, opens each
screen at 1440 or 390 px, records boxes and computed styles of marked elements, and compares
them with values read from the design file. It also saves a screenshot next to each frame export.

**Rationale**: unit tests cannot see layout, and earlier features passed their tests while
looking wrong. **Alternatives**: pixel diffing (design and browser rasterise text differently, so
it reports noise); review by eye only (misses small offsets).

## R3. Where the check runs

**Decision**: `docker/docker-compose.visual.yml`, using the official Playwright image, run as its
own Compose project so it has its own database and publishes no ports.

**Rationale**: R-01, and seeding must not write into the development database.

## R4. Widths between and beyond the frames

**Decision**: mobile layout below 768 px; from 768 px the desktop layout with 32 px side padding
and content capped at 1176 px, centred. At 1440 px this gives the drawn 132 px.

## R5. Set table sizing

**Decision**: fixed column widths as drawn: Set 56, Status 128, Reps 64/80 (Done), Weight 88/96,
%1RM 72, RPE 64/80, Notes takes the rest, actions 72. Column types with no drawing use 64/80.
When the columns do not fit, the table scrolls inside its card.

## R6. Functions that the frames do not show

**Decision**: keep every function and place it so the drawn appearance is unchanged.

| Function | Place |
|---|---|
| Set or change a 1RM | activate the pill |
| Remove a 1RM | drawn trash icon on hover or focus; inside the 1RM dialog on touch |
| Missing 1RM | pill shows "not set"; the %1RM cell shows a dash with a description |
| Return an overridden value to automatic | icon inside the cell while it has focus |
| Automatic (calculated) value | muted text with a description |
| Rename a column | activate its name in the column menu |
| Mobile: change exercise | item in the exercise "..." menu |
| Mobile: make rest day | the day type pill becomes the button |
| Mobile: rounding | item in the column menu |

**Alternatives**: showing extra controls (breaks fidelity); dropping them (breaks FR-009).

## R7. Frames that conflict with permissions or data

**Decision**: permissions and stored data win. The trainee frame shows Share and Edit, which a
trainee may not use; they are not shown. The Tip box has no data. The column menu's Tempo and
Rest are sample entries; the menu lists the real column types.

## R8. Exercise details order

**Decision**: follow the frame (tags, images, instructions). Equipment becomes the first tag, so
the separate Equipment section goes. This replaces the order in feature 001's FR-028, as
constitution Principle VI requires.
