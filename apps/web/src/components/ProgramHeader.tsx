import type { DayLabeling, ProgramStats as Stats, UnitSystem, Visibility } from "@pwr-bldr/shared";
import { cn } from "@/lib/cn";
import { useIsMobile } from "../lib/useIsMobile";
import { Icon } from "./Icon";
import { DescriptionField } from "./program/DescriptionField";
import { ProgramTagField } from "./program/ProgramTagField";
import { ProgramStats } from "./program/ProgramStats";
import { ProgramTags } from "./program/ProgramTags";
import { VisibilitySelect } from "./program/VisibilitySelect";
import { VisibilityTag } from "./program/VisibilityTag";
import { UnitSelectors } from "./UnitSelectors";
import { Button } from "./ui/button";
import { SelectPill } from "./ui/select-pill";

export type HeaderMode = "editing" | "viewer-editor" | "trainee" | "view-copy" | "read";

interface Props {
  mode: HeaderMode;
  name: string;
  nameError?: string;
  onRename?: (name: string) => void;
  unitSystem: UnitSystem;
  coach?: string | null;
  visibility: Visibility;
  /** Given only to the owner: while editing, the select replaces the tag. */
  onVisibilityChange?: (visibility: Visibility) => void;
  /** A coached copy, which cannot be made public. */
  coached?: boolean;
  /** Null for those who are not told of ratings and copies. */
  stats?: Stats | null;
  /** The Rate button, for those who may rate. */
  rate?: React.ReactNode;
  tags: string[];
  description: string;
  /** Used while editing. */
  onTagsChange?: (tags: string[]) => void;
  onDescriptionChange?: (description: string) => void;
  dayLabeling?: DayLabeling;
  onLabelingChange?: (labeling: DayLabeling) => void;
  onDiscard?: () => void;
  onSave?: () => void;
  saveDisabled?: boolean;
  onShare?: () => void;
  onCopy?: () => void;
  copyDisabled?: boolean;
  onEdit?: () => void;
  /** The trainee's only action (009 FR-032). */
  onEndCoaching?: () => void;
}

const LABELINGS = [
  { value: "NUMBERED", label: "Numbered days" },
  { value: "WEEKDAYS", label: "Weekdays" },
] as const;

/**
 * Program header (FR-016; design "Program header"). Title block: eyebrow (Caption muted), name
 * (Heading 1), stats, tags, description and unit pills, gap 8. Actions sit at the bottom right, gap 8: editing (Day labels,
 * Discard, Save changes), owner or full viewing (Share, Copy, Edit; Rate first for those who may rate), view and copy (Rate, Copy), and
 * trainee (End coaching; the coach follows the eyebrow, accepted difference 4) and read only (none). The
 * visibility tag follows the name, except while the owner chooses it in the select after the units.
 *
 * Below 768 px the title block stacks above the actions (gap 16): Day labels wraps onto its own
 * row 8 px under the units, or sits beside the Visibility select when there is one; Discard and Save
 * share the width, and Copy fills what is left.
 */
export function ProgramHeader(props: Props) {
  const { mode, name, nameError, unitSystem, coach } = props;
  const editing = mode === "editing";
  const hasActions = mode !== "read";
  const choosing = editing && !!props.onVisibilityChange;
  const mobile = useIsMobile();
  // On mobile, Day labels shares the Visibility select's row (design "Program editor · Mobile").
  const labelsBesideVisibility = choosing && mobile;
  const dayLabels = (
    <SelectPill
      size="md"
      aria-label="Day labels"
      options={LABELINGS}
      value={props.dayLabeling ?? "NUMBERED"}
      onChange={(e) => props.onLabelingChange?.(e.target.value as DayLabeling)}
    />
  );
  return (
    <header
      data-slot="program-header"
      className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end md:justify-between md:gap-x-0"
    >
      <div className="flex max-w-full min-w-0 flex-col gap-2">
        <span className="text-caption wrap-anywhere text-text-muted">
          Program{mode === "trainee" && coach ? ` · Coached by ${coach}` : ""}
        </span>
        <div className="flex max-w-full min-w-0 items-center gap-3">
        {editing ? (
          <input
            className="h-9 max-w-full min-w-[4ch] rounded-sm bg-transparent text-h1 text-text outline-none [field-sizing:content] focus-visible:ring-2 focus-visible:ring-focus aria-[invalid=true]:text-danger"
            aria-label="Program name"
            aria-invalid={!!nameError}
            aria-describedby={nameError ? "program-name-error" : undefined}
            value={name}
            onChange={(e) => props.onRename?.(e.target.value)}
          />
        ) : (
          <h1 className="truncate text-h1 text-text" title={name}>
            {name}
          </h1>
        )}
          {!choosing && <VisibilityTag visibility={props.visibility} />}
        </div>
        {nameError && (
          <p id="program-name-error" className="text-body text-danger">
            {nameError}
          </p>
        )}
        {props.stats && <ProgramStats stats={props.stats} />}
        {editing ? (
          <>
            <ProgramTagField value={props.tags} onChange={(tags) => props.onTagsChange?.(tags)} />
            <DescriptionField value={props.description} onChange={(value) => props.onDescriptionChange?.(value)} />
          </>
        ) : (
          <>
            <ProgramTags tags={props.tags} />
            {props.description && (
              <p data-slot="program-description" className="max-w-120 text-body-sm break-words text-text-muted">
                {props.description}
              </p>
            )}
          </>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <UnitSelectors unitSystem={unitSystem} />
          {choosing && (
            <VisibilitySelect value={props.visibility} coached={!!props.coached} onChange={props.onVisibilityChange!} />
          )}
          {labelsBesideVisibility && dayLabels}
        </div>
      </div>

      {hasActions && (
        // Below 768 px the actions box dissolves: Day labels sits 8 px under the units, and the
        // buttons form their own row 16 px below it.
        <div className={cn("flex items-center gap-2 md:shrink-0", editing ? "max-md:contents" : "max-md:w-full")}>
          {editing && (
            <>
              {!labelsBesideVisibility && <div className="max-md:-mt-2">{dayLabels}</div>}
              <div className="flex gap-2 max-md:w-full">
                <Button variant="secondary" className="max-md:flex-1" onClick={props.onDiscard}>
                  Discard
                </Button>
                <Button className="max-md:flex-1" onClick={props.onSave} disabled={props.saveDisabled}>
                  <Icon.Check />
                  Save changes
                </Button>
              </div>
            </>
          )}
          {mode === "viewer-editor" && (
            <>
              {props.rate}
              {props.onShare && (
                <Button variant="secondary" onClick={props.onShare}>
                  Share
                </Button>
              )}
              {props.onCopy && (
                <Button variant="secondary" className="max-md:flex-1" onClick={props.onCopy} disabled={props.copyDisabled}>
                  Copy to my programs
                </Button>
              )}
              <Button onClick={props.onEdit}>Edit</Button>
            </>
          )}
          {mode === "trainee" && (
            <Button variant="danger" className="max-md:flex-1" onClick={props.onEndCoaching}>
              End coaching
            </Button>
          )}
          {mode === "view-copy" && props.rate}
          {mode === "view-copy" && props.onCopy && (
            <Button variant="secondary" className="max-md:flex-1" onClick={props.onCopy} disabled={props.copyDisabled}>
              Copy to my programs
            </Button>
          )}
        </div>
      )}
    </header>
  );
}
