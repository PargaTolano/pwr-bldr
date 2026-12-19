import type { DayLabeling, UnitSystem } from "@pwr-bldr/shared";
import { Icon } from "./Icon";
import { UnitSelectors } from "./UnitSelectors";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { NativeSelect } from "./ui/native-select";

export type HeaderMode = "editing" | "viewer-editor" | "trainee" | "view-copy";

interface Props {
  mode: HeaderMode;
  name: string;
  nameError?: string;
  onRename?: (name: string) => void;
  unitSystem: UnitSystem;
  coach?: string | null;
  dayLabeling?: DayLabeling;
  onLabelingChange?: (labeling: DayLabeling) => void;
  onDiscard?: () => void;
  onSave?: () => void;
  saveDisabled?: boolean;
  onShare?: () => void;
  onCopy?: () => void;
  copyDisabled?: boolean;
  onEdit?: () => void;
}

/**
 * Program header (FR-016). The eyebrow, name and unit selectors always show. Actions depend on the mode:
 * editing (labeling, Discard, Save changes), owner or full viewing (Share, Copy, Edit), view and copy
 * (Copy), and trainee (no actions, only the "Coached by" note).
 */
export function ProgramHeader(props: Props) {
  const { mode, name, nameError, unitSystem, coach } = props;
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex max-w-full min-w-0 flex-col gap-2">
        <span className="text-caption text-text-muted">Program</span>
        {mode === "editing" ? (
          <>
            <Input
              className="h-10 w-80 text-h1"
              aria-label="Program name"
              aria-invalid={!!nameError}
              value={name}
              onChange={(e) => props.onRename?.(e.target.value)}
            />
            {nameError && <p className="text-body text-danger">{nameError}</p>}
          </>
        ) : (
          <h1 className="truncate text-h1 text-text" title={name}>
            {name}
          </h1>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <UnitSelectors unitSystem={unitSystem} />
          {mode === "trainee" && coach && <p className="text-body-sm text-text-muted">Coached by {coach}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {mode === "editing" && (
          <>
            <NativeSelect
              className="w-40"
              aria-label="Day labels"
              value={props.dayLabeling}
              onChange={(e) => props.onLabelingChange?.(e.target.value as DayLabeling)}
            >
              <option value="NUMBERED">Numbered days</option>
              <option value="WEEKDAYS">Weekdays</option>
            </NativeSelect>
            <Button variant="secondary" onClick={props.onDiscard}>
              Discard
            </Button>
            <Button onClick={props.onSave} disabled={props.saveDisabled}>
              <Icon.Check />
              Save changes
            </Button>
          </>
        )}
        {mode === "viewer-editor" && (
          <>
            {props.onShare && (
              <Button variant="secondary" onClick={props.onShare}>
                Share
              </Button>
            )}
            <Button variant="secondary" onClick={props.onCopy} disabled={props.copyDisabled}>
              Copy to my programs
            </Button>
            <Button onClick={props.onEdit}>Edit</Button>
          </>
        )}
        {mode === "view-copy" && (
          <Button variant="secondary" onClick={props.onCopy} disabled={props.copyDisabled}>
            Copy to my programs
          </Button>
        )}
      </div>
    </header>
  );
}
