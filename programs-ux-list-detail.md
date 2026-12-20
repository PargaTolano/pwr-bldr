# Programs UX — List & Detail: Design Constraints

Source: `pwr-bldr-ux.figcraft` (pages: `00 · Design System`, `Palette`, `Programs`).
Everything below is extracted from the design file and is binding for implementation. Where a value is a theme token, use the token, never the raw hex.

---

## 1. Global

- **Product**: pwr-bldr — strength training program builder and logger, for coaches and lifters.
- **Platform**: web. Desktop frames are **1440 px** wide; mobile frames are **390 px** wide.
- **Theme**: Dark only (single `Dark` mode).
- **Language/voice**: English. Direct, terse, action verbs ("Add set", "Save changes", "Duplicate day").
- **Accessibility**: WCAG AA — text contrast ≥ 4.5:1, large text and controls ≥ 3:1, touch targets ≥ 44 px.
- **Icons**: Lucide-style outline, **16 px**, **1.5 px** stroke, round caps. Never emoji. Available set: Chevron down, Chevron right, Plus, X, Check, Copy, Trash, Grip, More, Columns, Note, Minus, Circle, Search, Upload, Image.

## 2. Color tokens

### Palette (raw)
| Name | Hex | Role |
|---|---|---|
| Onyx | `#06080A` | Page background |
| Midnight | `#0A2233` | Surfaces |
| Deep Ocean | `#0F405E` | Borders / inputs |
| Teal | `#0F6A64` | Secondary |
| Mint | `#0FBF9B` | Primary / success |
| Coral | `#E0505E` | Error / destructive |
| Amber | `#E0A23C` | Warning / attempted |

### Theme (semantic) — use these in code
| Token | Value |
|---|---|
| Background | Onyx `#06080A` |
| Surface | Midnight `#0A2233` |
| Surface raised | mix(Midnight → Deep Ocean, 45%) ≈ `#0C3046` |
| Surface sunken | mix(Onyx → Midnight, 50%) ≈ `#08151F` |
| Text | Neutral/50 `#F4F5F7` |
| Text muted | Neutral/300 `#B4BBC4` |
| Border | Deep Ocean `#0F405E` |
| Primary | Mint `#0FBF9B` |
| Primary hover | Primary/300 `#6ED0B4` |
| On primary | Onyx `#06080A` |
| Focus | Mint `#0FBF9B` |
| Secondary | Teal `#0F6A64` |
| Accent | Deep Ocean `#0F405E` |
| Success | Mint `#0FBF9B` |
| Success subtle | Mint @ 14% (`#0FBF9B24`) |
| Warning | Amber `#E0A23C` |
| Warning subtle | Amber @ 16% (`#E0A23C29`) |
| Danger | Coral `#E0505E` |
| Danger subtle | Coral @ 16% (`#E0505E29`) |
| Info | `#41AAEF` |

Primitive ramps (Primary, Secondary, Accent, Neutral, 50–900) exist; only reference them through the theme tokens above.

## 3. Typography

Inter for UI, JetBrains Mono for numbers/code. Base body 14 px.

| Style | Font | Size / Line height | Weight | Tracking |
|---|---|---|---|---|
| Display | Inter | 32 / 40 | Semi Bold | -1% |
| Heading 1 | Inter | 28 / 36 | Semi Bold | -1% |
| Heading 2 | Inter | 22 / 28 | Semi Bold | 0 |
| Heading 3 | Inter | 16 / 24 | Semi Bold | 0 |
| Body large | Inter | 16 / 24 | Regular | 0 |
| Body | Inter | 14 / 20 | Regular | 0 |
| Body strong | Inter | 14 / 20 | Semi Bold | 0 |
| Body small | Inter | 12 / 16 | Regular | 0 |
| Label | Inter | 13 / 16 | Medium | 0 |
| Caption | Inter | 11 / 16 | Medium | +4% |
| Code | JetBrains Mono | 13 / 20 | Regular | 0 |

- **All numeric values in set tables use the mono font (Code) and are right-aligned.**

## 4. Shape, spacing, elevation

- **Spacing**: multiples of 4 only. Tokens: `Space/4, 8, 12, 16, 20, 24, 32, 40, 48, 64`.
- **Radius**: `Radius/S` 4 (inputs, cells, icon buttons), `Radius/M` 8 (buttons, menus), `Radius/L` 12, `Radius/Full` 9999 (pills/badges).
- **Borders**: `Border/Default` 1 px, `Border/Focus` 2 px.
- **Elevation**: flat. Shadows only on floating menus:
  - Shadow/S: 0 1 2 0, `#0F172A` @ 3%
  - Shadow/M: 0 4 10 -2, `#0F172A` @ 4%
  - Shadow/L: 0 12 28 -6, `#0F172A` @ 5.5% (used by Status menu and Columns menu)

## 5. Page layouts

| Frame | Width | Main padding (T R B L) | Section gap |
|---|---|---|---|
| Desktop (all program screens, program list) | 1440 | 32 / 132 / 64 / 132 | 24 |
| Mobile (all program screens, program list) | 390 | 24 / 16 / 32 / 16 | 16 |

- Page background: `Background`.
- **Top bar** (component): height 56, fill `Surface sunken`, 1 px bottom border `Border`, horizontal padding 32 (desktop) / 16 (mobile), space-between. Left: brand mark + "pwr-bldr" / section name ("Programs"). Right: user email + secondary button.

## 6. Program list

Screens: `Program list` (1440) and `Program list · Mobile` (390).

- **Page header**: Title "Programs" + summary line (e.g. "3 programs · 1 you coach"); primary button **"New program"** with Plus icon on the right.
- **Toolbar**: segmented filter with counts — **All · Owned · Shared · Coached** — then spacer, then **Search field** ("Search programs", Search icon).
- **Table columns**: **Name** (program name + role pill: `Owner` / `Coaching`), **Trainee** (avatar initial + email, or "—"), **Coach** (avatar initial + "You"/email, or "—"), **Last update ↓** (date on one line, time below; default sort descending), **Actions** (icon buttons: Duplicate `Tone=Default`, Delete `Tone=Danger`).
- Rows have a hover state.

### New program dialog
- Width 540, fill `Surface`. Header padding 20/16/16/24, body padding 0/24/24/24 with gap 16, 1 px divider `Border`, footer 64 high on `Surface sunken`, right-aligned Ghost + Primary buttons, gap 8.
- Fields: **Name** (Text field) and a row with **Units** select and **Day labels** select. Dropdown menus are 240 wide, fill `Surface raised`, padding 4, item gap 2.

## 7. Program detail

Three modes, each with desktop and mobile frames:

| Mode | Frame | Header actions |
|---|---|---|
| Owner edit | `Program editor` | Day naming select ("Numbered days"), **Discard** (Secondary), **Save changes** (Primary, Check icon) |
| Trainee view | `Program Trainee View Mode` | **Share** (Secondary), **Copy to my programs** (Secondary), **Edit** (Primary) |
| View & copy (non-owner) | `Program View and Copy Mode` | **Copy to my programs** (Secondary) only |

### Program header
- Eyebrow "Program", program name, and a **Units** row with two selects: **Weight** (`kg`/`lb`) and **Distance** (e.g. `yd`). Unit selects are visible in **all** modes (view-only display conversion).
- Day naming select is hidden outside edit mode.

### 1RM panel
- Title "1RM", hint "Used to work out %1RM in every set", Ghost button **"Add lift"** (edit only).
- List of lifts: exercise name + value with unit (e.g. "144.2 kg").

### Hierarchy: Week > Day > Block > Exercise > Sets
- Week, Day, Block and Exercise are **collapsible** (Open/Closed variants; Chevron down = open, Chevron right = closed). **Sets always stay a table** — never collapsed into cards.

**Week header** — Name ("Week 1"), summary ("1 training day · 13 sets"), progress badge ("13/13 sets", Completed style; "0/13 sets", Pending style), **Duplicate week** (Secondary), Remove (Danger icon button). Below weeks: **Add week** (Secondary).

**Day header** — Grip (drag), Name ("Day 1"), type pill ("Training day"), summary ("2 blocks · 7 exercises · 13 sets"), progress badge, **Make rest day** (Ghost), **Duplicate day** (Secondary), Remove (Danger icon). Below days: **Add day** (Ghost).

**Block header** — 48 high, padding 0/8, gap 8. Grip, 3×18 Mint accent bar (radius 2), Name (16/600, `Text`), **Rounding pill** ("Rounding: none"; 11/500 `Text muted` on `Surface raised`, radius full, padding 2/8), summary ("4 exercises · 7 sets", 13 px `Text muted`), spacer, **Columns** (Secondary, Columns icon), **Duplicate** (Secondary, Copy icon), **Delete** (Danger: Coral text/icon on `Danger subtle`). Buttons are 32 high, radius 8, padding 0/12, gap 8. Below blocks: **Add block** (Secondary).

**Coach notes** (block level) — `Notes field` component, 480 wide: Note icon + label **"Coach notes"** + counter **"0/1000"**; textarea placeholder "Cues, intent or reminders for this block". In trainee/view modes it renders read-only with the label meta **"Read only"** and plain text body.

**Block footer** — **Add exercise** (Ghost).

**Exercise header** — Open / Closed / Empty variants. Grip, Title (name + summary "3 sets · 7 × 100.06 kg · RPE 7"), status badge ("3/3 done"), **Change** (Ghost, edit only), More (icon button). The **Empty** variant (no exercise chosen) hides status/Change and shows a Danger Remove icon button.

**Exercise footer** — **Add set** (Ghost, Plus icon).

### Choose exercise / Exercise details / Create exercise dialogs
- All 560 wide, fill `Surface`, header padding 20/16/12–16/24, close icon button top-right.
- Choose exercise: focused Search field ("Search exercises"), list of `Exercise option` rows (Default/Hover: name, tag, "Details" link), footer on `Surface sunken`: hint "Can't find it? Add your own." + Secondary button.
- Exercise details: title, meta tags (equipment, muscle, mechanic), body with Images, Instructions, Tip.
- Create exercise: Basics, Attributes, Primary muscles, Secondary muscles (Chips, Selected=True shows Check icon), Images (Upload); footer Ghost + Primary, right-aligned.

## 8. Set table

### Header (`Set table header`)
- Height 32, fill `Surface sunken`, padding 0/8.
- Column order and fixed widths:

| Column | Label | Width | Align |
|---|---|---|---|
| Set | Set | 56 | left (Grip + number) |
| Status | Status | 128 | left |
| Reps | Reps | 64 | right |
| Reps done | Done | 80 | — |
| Weight | `Kg`/`Lb` (unit-dependent) | 88 | right |
| Weight done | Done | 96 | — |
| %1RM | %1RM | 72 | right |
| RPE | RPE | 64 | right |
| RPE done | Done | 80 | — |
| Notes | Notes | 364 | left, padding 0/12 |
| Actions | — | 72 | right (hidden outside edit mode) |

- Each column cell: height 48, padding 0/8.
- A column marked **Log actual** adds its **"Done"** column right after it.

### Row (`Set row`, variants Status × Mode)
- Row: width 1180, height 48 (136 with Failure reason), fill `Surface`, padding 0/8.
- **Set**: Grip icon + set number (Code, `Text`).
- **Status**: Status badge (see §9).
- **Planned values** (Reps, Weight, %1RM, RPE):
  - Mode=View → plain text, Code 13/20, `Text muted`, right-aligned (e.g. `7`, `100.06`, `75.5%`).
  - Mode=Edit → `Cell input`.
- **Done values** (Reps done, Weight done, RPE done) → always `Cell input` (trainee logs them).
- **Notes**: per-set notes cell; placeholder "Add a note" (Body small, `Text muted`). Edit state is an inline `Note input` (28 high, `Surface sunken`, 1 px `Focus` border, radius 4).
- **Actions** (edit only): Duplicate icon button (`Tone=Default`) + Delete icon button (`Tone=Danger`), 28×28, radius 4, gap 4.
- **Failure reason** (Status=Attempted only): block under the cells, padding 0/72/12/64, gap 4. Label row: **"Failure reason"** (Caption, `Warning`) + counter **"0/500"** (Caption, `Text muted`). Textarea: height 56, `Surface sunken`, 1 px `Warning` border, radius 4, padding 8/12, placeholder "Why wasn't the set completed?".

### Cell input (`Cell input`)
Height 28, radius `Radius/S` (4), padding 0/8, value right-aligned, Code 13/20.

| State | Fill | Border | Text |
|---|---|---|---|
| Default | `Surface sunken` | 1 px `Border` | `Text` |
| Empty | `Surface sunken` | 1 px `Border` | "—" in `Text muted` |
| Focus | `Surface sunken` | `Focus` (Mint) | `Text` |
| Error | `Danger subtle` | `Danger` | `Danger` |
| Read only | none | none | `Text` |

### Columns menu (block-level "Columns" button)
- 300 wide, `Surface raised`, 1 px `Border`, radius 8, Shadow/L, padding 4, gap 2.
- Header: "Table columns" + hint "Drag to reorder. Log actual adds a Done column."
- Column labels row: "Column" / "Log actual".
- Each `Column option` row: Grip (drag to reorder; Dragging state exists), **Show** checkbox, label, **Log actual** toggle.
- Options in the design: **Reps**, **Weight (kg)**, **%1RM**, **RPE**, **Tempo**, **Rest**. Default shown: Reps, Weight, %1RM, RPE (Log actual on for Reps, Weight, RPE; off for %1RM). Tempo and Rest hidden by default.
- Footer: Ghost button.

## 9. Status

### Status badge (pill)
Height 20, radius full, padding 2/6, gap 4, label Caption (11/500). A chevron is shown when the badge is an interactive picker (Edit/log), hidden when read-only.

| Status | Icon | Label color | Fill |
|---|---|---|---|
| Completed | Check | `Success` `#0FBF9B` | `Success subtle` (Mint @ 14%) |
| Attempted | Minus | `Warning` `#E0A23C` | `Warning subtle` (Amber @ 16%) |
| Pending | 6 px outlined dot (`Text muted`) | `Text muted` | `Surface raised` |
| Missed | X | `Danger` `#E0505E` | `Danger subtle` (Coral @ 16%) |

The same badge is reused for progress summaries ("13/13 sets", "3/3 done", "0/13 sets").

### Status menu (picker)
- Opens on click of the status pill. 200 wide, `Surface raised`, 1 px `Border`, radius 8, Shadow/L, padding 4, gap 2.
- Header "Set status", then items **Completed** (Check), **Attempted** (Minus), **Pending** (Circle). The selected item shows a trailing Check. Items have Default and Hover states.
- Only these three are pickable for a set. Pending is neutral; choosing **Attempted** reveals the Failure reason field.

## 10. Buttons & controls

| Component | Spec |
|---|---|
| Button / Primary | 32 high, radius 8, padding 0/12, gap 8, fill `Primary`, text `On primary`, Label style |
| Button / Secondary | fill `Surface raised`, 1 px `Border`, text `Text` |
| Button / Ghost | no fill, no border, text `Text` / `Primary` |
| Button / Danger | fill `Danger subtle`, text + icon `Danger` |
| Icon button | 28×28, radius 4; `Tone=Default` or `Tone=Danger` |
| Checkbox | `Checked=True` (Check icon) / `Checked=False` |
| Toggle | `On=True` / `On=False` (knob) |
| Text field | Label above input; Default / Focus (Focus = Mint border + caret) |
| Select field | Label above; Default / Open |
| Search field | Search icon + placeholder; Default / Focus |
| Chip | `Selected=False` / `Selected=True` (leading Check) |
| Menu item | Icon + label + optional trailing selected Check; Default / Hover |

## 11. Permissions by mode

| Element | Owner edit | Trainee view | View & copy |
|---|---|---|---|
| Units selects (weight, distance) | ✓ | ✓ | ✓ |
| Grip / drag handles | ✓ | hidden | hidden |
| Duplicate / Remove / Delete (week, day, block, set) | ✓ | hidden | hidden |
| Make rest day, Add week/day/block/exercise/set | ✓ | hidden | hidden |
| Columns button | ✓ | hidden | hidden |
| Exercise "Change" | ✓ | hidden | hidden |
| Planned values (Reps, Weight, %1RM, RPE) | Cell input | read-only text | read-only text |
| Done values + Status + set Notes + Failure reason | editable | editable | read-only |
| Coach notes | editable (0/1000) | read-only ("Read only") | read-only |
| Rounding pill | ✓ | ✓ | ✓ |

## 12. Mobile (390)

- Same structure as desktop, Main padding 24/16/32/16, gap 16, top bar padding 0/16.
- Header summaries (week/day/block/exercise) are hidden; Block rounding pill and Day progress are hidden.
- Header buttons collapse to **icon-only** (Duplicate week/day, Columns, Duplicate, Delete keep icon, lose label).
- **The set table keeps full desktop columns and scrolls horizontally** (`Set table · scrolls horizontally`); it never reflows into cards.
