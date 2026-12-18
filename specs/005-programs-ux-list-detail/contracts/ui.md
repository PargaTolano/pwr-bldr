# UI Contract: Programs UX Redesign

The visual values (colors, sizes, spacing) are in [programs-ux-list-detail.md](../../../programs-ux-list-detail.md). This contract fixes what tests rely on: accessible names, roles, visible text and which controls appear in which mode. Tests query by role and accessible name, never by class.

## Shared primitives (`apps/web/src/components/ui/`)

| Primitive | Variants / states | Accessibility |
|---|---|---|
| `Button` | `variant`: `primary`, `secondary`, `ghost`, `danger`; `size`: `md` (32 px), `icon` (28 px) | icon-only buttons require `aria-label` |
| `Badge` | `tone`: `success`, `warning`, `neutral`, `danger`; optional icon and chevron | text is the accessible name |
| `CellInput` | `default`, `empty` (shows "—"), `focus`, `error` (`aria-invalid="true"`), `readOnly` | label from its column and set number, e.g. "Reps done, set 2" |
| `DropdownMenu` | label, items with icon, trailing check for the selected item | `menu` / `menuitemradio` roles, `aria-checked` on the current item |
| `Segmented` | items with a count | `tablist` / `tab`, `aria-selected` |
| `SearchField` | default, focus | `searchbox` named "Search programs" |
| `ToggleSwitch` | on, off | `switch` |
| `CollapsibleSection` | open, closed | trigger is a `button` named "Collapse {name}" / "Expand {name}" with `aria-expanded` |

## Top bar

- Text "pwr-bldr", section "Programs", the user's email, and a `button` "Log out".

## Program list (`/programs`)

| Element | Contract |
|---|---|
| Heading | `heading` level 1 "Programs"; summary text "{n} program(s) · {m} you coach" (second part only when m > 0) |
| New program | `button` "New program" |
| Filters | `tablist` "Filter programs" with tabs "All {n}", "Owned {n}", "Shared {n}", "Coached {n}"; All selected first |
| Search | `searchbox` "Search programs"; no match → text "No programs match ‘{term}’." |
| Row | link to the program named by the program name; role pill text "Owner", "Coaching", "Full", "Trainee" or "View and copy" |
| Duplicate | `button` "Duplicate {name}"; present for OWNED, COACHED, SHARED+FULL, SHARED+VIEW_COPY; absent for SHARED+TRAINEE |
| Delete | `button` "Delete {name}"; existing rules and confirmation |
| Order | rows sorted by last update, newest first |

## Program detail (`/programs/:id`)

### Header actions by mode

| Mode | Buttons present | Also |
|---|---|---|
| Editing (OWNER/FULL with draft) | day-labeling select, "Discard", "Save changes" | — |
| Viewing, OWNER | "Share", "Copy to my programs", "Edit" | — |
| Viewing, FULL | "Copy to my programs", "Edit" | — |
| TRAINEE | none | text "Coached by {coach email}" |
| VIEW_COPY | "Copy to my programs" | — |

Weight and Distance unit selects are present in every mode.

### Sections

| Section | Always | Editing only |
|---|---|---|
| Week | collapse trigger, name, summary, progress pill "{d}/{t} sets" | "Duplicate week", "Remove {week}" |
| Day | collapse trigger, name, "Training day"/"Rest day", summary, progress pill (training days) | drag handle, "Make rest day"/"Make training day", "Duplicate day", "Remove {day}" |
| Block | collapse trigger, name, rounding pill `button` "Rounding: none" / "Rounding: {step} {unit}" (blocks with a weight column), summary, Coach notes ("Coach notes" + "Read only" outside editing) | drag handle, "Columns", "Duplicate", "Delete" |
| Exercise | collapse trigger, name, summary, progress pill "{d}/{t} done" | drag handle, "Change", `button` "More actions for {exercise}" → menu items "Exercise details", "Remove exercise" |

### Set table

- Column headers in order: "Set", "Status", each shown column then "Done" when logged, "Notes", and an unlabeled Actions column in editing mode only.
- Status pill: `button` "Status: {Completed|Attempted|Pending}, set {n}" when changeable (opens menu "Set status" with items Completed, Attempted, Pending); plain text otherwise.
- Attempted row: `textbox` "Failure reason, set {n}" with counter "{len}/500".
- Editing rows: `button` "Duplicate set {n}", `button` "Delete set {n}".

### Columns menu

- Opened by "Columns"; title "Table columns"; one row per existing column type with a `checkbox` "Show {column}", a drag handle, and a `switch` "Log actual {column}".

## Breakpoint

Below 768 px: header action labels become visually hidden (names unchanged), summaries and the block rounding pill / day progress pill are hidden, and the set table sits in a horizontally scrollable region `region` "Sets for {exercise}".
