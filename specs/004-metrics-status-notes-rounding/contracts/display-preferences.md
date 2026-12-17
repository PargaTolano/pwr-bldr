# UI Contract: display preferences and set table

## Local storage

- **Key**: `pwr-bldr:display:<userId>`, one per account on the device.
- **Value**: JSON validated by `displayPreferences` (`packages/shared/src/schemas/units.ts`):

```text
{ weightUnit?: "kg" | "lbs",
  distanceUnit?: "m" | "yd" | "ft" | "in",
  rounding: { [blockId: uuid]: 1 | 1.5 | 2 | 2.5 | 5 } }
```

- If the stored value is unreadable or invalid, the defaults are used and no error is shown.
- If a write fails, the choice is kept in memory until reload.
- A change in one tab reaches other open tabs through the `storage` event.
- Never sent to the API (FR-009, FR-027).

## Controls

| Control | Where | Who | Modes | Effect |
|---|---|---|---|---|
| Weight unit `kg / lbs` | program toolbar (replaces "Weights in kg") and 1RM panel | anyone who can open the program | viewing, editing | every weight, prescribed, performed and 1RM, in every program |
| Distance unit `m / yd / ft / in` | program toolbar | anyone who can open the program | viewing, editing | every distance in every program |
| Rounding `None, 1, 1.5, 2, 2.5, 5` | block header, only for blocks with a WEIGHT column | anyone who can open the program | viewing, editing | that block, for this user |
| Label "Rounded to {n} {unit}" | next to the rounding selector | — | while rounding ≠ None | informs |

## Set table

**Columns, in order**:

1. Status
2. Set
3. The block's columns
4. **Notes**: fixed, always present, not a block column
5. Set actions (editing mode only)

**Header units**:

- Weight columns read "{name} ({kg|lbs})".
- Distance columns read "{name} ({m|yd|ft|in})".
- Time columns read "{name} (m:ss)".
- Power columns read "{name} (W)".

**Status cell**:

- The select is shown when the user can give feedback, otherwise a label.
- While the set is Attempted, it also shows an optional **Failure reason** field ("Why wasn't
  the set completed?", 500 characters at most).

**Notes cell**:

- A text area, saved on blur, 500 characters at most.
- Read-only for VIEW_COPY.

**Row highlight**:

| Status | Row background | Status text |
|---|---|---|
| COMPLETED | `bg-success/8` | `text-success-text` |
| ATTEMPTED | `bg-info/8` | `text-info-text` |
| PENDING | none | none |

**Weight cell with rounding on**:

- The value is rounded in the viewer's unit.
- When it differs from the stored value, a marker (`≈`) carries the accessible label
  "Rounded from {exact} {unit}". A tooltip shows the same text on hover and focus.
- In editing mode, when the weight comes from a percentage and a 1RM, the input is read-only
  with the hint "auto".
- Otherwise a typed weight is rounded on commit.

**Value formats**:

| Type | Format |
|---|---|
| TIME | `m:ss`, plus `.tt` when there is a fraction |
| POWER | `N W` |
| DISTANCE | up to 2 decimals, trailing zeros dropped |
| WEIGHT | computed: 1 decimal; typed: up to 2 decimals |

## Block

The notes heading is renamed from "Notes" to **"Coach Notes"**, in every mode.

## Theme tokens (`apps/web/src/index.css`)

| Token | `:root` (light) | `.dark` |
|---|---|---|
| `--success` | #2EA043 | #2EA043 |
| `--info` | #0969DA | #0969DA |
| `--success-text` | #1A7F37 | #2EA043 |
| `--info-text` | #0969DA | #4493F8 |
