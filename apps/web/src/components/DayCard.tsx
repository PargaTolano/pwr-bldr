import { type Day, type ProgramContent, type Weekday, WEEKDAYS } from "@pwr-bldr/shared";
import { useId, useState } from "react";
import { type DraftAction, LIMITS, nextFreeWeekday } from "../lib/draftReducer";
import type { Errors } from "../lib/validation";
import { AddBlockDialog } from "./AddBlockDialog";
import { WEEKDAY_NAMES } from "./AddDayDialog";
import { BlockCard } from "./BlockCard";
import { ConfirmDialog } from "./ConfirmDialog";
import { type Sort, SortableList } from "./SortableList";
import type { ExerciseRef } from "./OneRepMaxPanel";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { IconButton } from "./ui/icon-button";
import { CollapsibleSection } from "./ui/collapsible-section";
import { Icon } from "./Icon";
import { useSection } from "./collapse";
import { dayProgress, daySummary } from "../lib/programSummary";
import { ProgressPill } from "./ProgressPill";
import { NativeSelect } from "./ui/native-select";

export interface PageEditing {
  errors: Errors;
  dispatch: (action: DraftAction) => void;
  onSetOneRepMax: (exercise: ExerciseRef) => void;
}

interface Props {
  program: ProgramContent;
  day: Day;
  week: number;
  index: number;
  editing?: PageEditing;
  sort?: Sort;
}

export const dayLabel = (program: ProgramContent, day: Day, index: number) =>
  program.dayLabeling === "WEEKDAYS" && day.weekday ? WEEKDAY_NAMES[day.weekday] : `Day ${index + 1}`;

export function DayCard({ program, day, week, index, editing, sort }: Props) {
  const [addingBlock, setAddingBlock] = useState(false);
  const [confirm, setConfirm] = useState<"rest" | "remove" | null>(null);
  const useWeekdays = program.dayLabeling === "WEEKDAYS";
  const label = dayLabel(program, day, index);
  const path = `weeks.${week}.days.${index}.`;
  const rest = day.type === "REST";

  const toRest = () => editing?.dispatch({ type: "setDayType", week, day: index, dayType: "REST" });
  const days = program.weeks[week]?.days ?? [];
  const noWeekday = useWeekdays && nextFreeWeekday(days, index) === null;
  const cannotDuplicate = noWeekday || days.length >= LIMITS.days;
  const reasonId = useId();
  const duplicateReason = noWeekday ? "This week has no free weekday after this day." : "This week is full.";

  const sectionId = day.id ?? `day-${week}-${index}`;
  const { open, toggle } = useSection(sectionId);
  const progress = dayProgress(day);

  const toggleType = () => {
    if (!editing) return;
    if (rest) editing.dispatch({ type: "setDayType", week, day: index, dayType: "TRAINING" });
    else if (day.blocks.length > 0) setConfirm("rest");
    else toRest();
  };
  const typeLabel = rest ? "Rest day" : "Training day";

  // Design "Day 1": card (surface, border, radius 8); header 56 px, padding 0/12, gap 12 (8 below
  // 768 px); blocks in a column, gap 16, padding 4/16/16/16 (4/8/12/8 below 768 px), ending with
  // the day footer ("Add block", 8 px top padding).
  return (
    <>
    <CollapsibleSection
      ref={sort?.ref}
      style={sort?.style}
      aria-label={label}
      data-slot="day-card"
      className="flex flex-col rounded-md border border-border-color bg-surface"
      name={label}
      open={open}
      onOpenChange={toggle}
      header={(chevron) => (
        <div data-slot="day-header" className="flex h-14 items-center gap-2 bg-surface px-3 lg:gap-3">
          {chevron}
          {sort?.handle && <span className="contents max-md:hidden">{sort.handle}</span>}
          <h3 className="shrink-0 text-h3 text-text">{label}</h3>
          <Badge tone="accent" className={editing ? "max-md:hidden" : undefined}>
            {typeLabel}
          </Badge>
          {editing && (
            // One control for the day type: below 768 px it is the day-type pill, from 768 px the
            // Ghost "Make rest day" after the progress pill (research R6, contracts/ui.md).
            <Button
              variant="ghost"
              aria-label={rest ? "Make training day" : "Make rest day"}
              onClick={toggleType}
              className="max-md:h-5 max-md:rounded-full max-md:bg-accent max-md:px-2 max-md:text-caption max-md:text-text md:order-1"
            >
              <span className="md:hidden">{typeLabel}</span>
              <span className="max-md:hidden">{rest ? "Make training day" : "Make rest day"}</span>
            </Button>
          )}
          {!rest && (
            <span className="min-w-0 truncate text-code text-text-muted max-md:hidden">{daySummary(day)}</span>
          )}
          <span className="flex-1" />
          {progress && <ProgressPill progress={progress} unit="sets" className="max-md:hidden" />}
          {editing && (
            <>
              {useWeekdays && (
                <NativeSelect
                  className="h-8 w-36 md:order-1"
                  aria-label={`Weekday of ${label}`}
                  value={day.weekday ?? ""}
                  onChange={(e) =>
                    editing.dispatch({ type: "setWeekday", week, day: index, weekday: e.target.value as Weekday })
                  }
                >
                  {WEEKDAYS.map((weekday) => (
                    <option key={weekday} value={weekday}>
                      {WEEKDAY_NAMES[weekday]}
                    </option>
                  ))}
                </NativeSelect>
              )}
              <Button
                variant="secondary"
                className="md:order-1"
                aria-label={`Duplicate ${label}`}
                aria-describedby={cannotDuplicate ? reasonId : undefined}
                title={cannotDuplicate ? duplicateReason : undefined}
                disabled={cannotDuplicate}
                onClick={() => editing.dispatch({ type: "duplicateDay", week, day: index })}
              >
                <Icon.Copy />
                <span className="max-lg:sr-only">Duplicate day</span>
              </Button>
              {cannotDuplicate && (
                <span id={reasonId} className="sr-only">
                  {duplicateReason}
                </span>
              )}
              <IconButton tone="danger" className="md:order-1" aria-label={`Remove ${label}`} onClick={() => setConfirm("remove")}>
                <Icon.Trash />
              </IconButton>
            </>
          )}
        </div>
      )}
    >
      <div className="flex flex-col gap-4 px-2 pt-1 pb-3 md:px-4 md:pb-4">
        {editing?.errors[`${path}weekday`] && (
          <p className="text-body text-danger">{editing.errors[`${path}weekday`]}</p>
        )}

        <SortableList
          items={day.blocks}
          onMove={editing ? (from, to) => editing.dispatch({ type: "moveBlock", week, day: index, from, to }) : undefined}
          label={(block) => `block ${block.title}`}
        >
          {(block, b, blockSort) => (
            <BlockCard
              block={block}
              unitSystem={program.unitSystem}
              sort={blockSort}
              editing={
                editing && {
                  ...editing,
                  at: { week, day: index, block: b },
                  path: `${path}blocks.${b}.`,
                  dayBlocks: day.blocks.length,
                }
              }
            />
          )}
        </SortableList>
        {editing && !rest && (
          <div data-slot="day-footer" className="flex pt-2">
            <Button variant="secondary" onClick={() => setAddingBlock(true)}>
              <Icon.Plus />
              Add block
            </Button>
          </div>
        )}
      </div>
    </CollapsibleSection>
      {addingBlock && (
        <AddBlockDialog
          onClose={() => setAddingBlock(false)}
          onAdd={(title, description) =>
            editing?.dispatch({ type: "addBlock", week, day: index, title, description })
          }
        />
      )}
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "rest" ? "Make this a rest day?" : "Remove day?"}
        description="Its blocks will be removed when you save."
        confirmLabel={confirm === "rest" ? "Make rest day" : "Remove"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === "rest") toRest();
          else editing?.dispatch({ type: "removeDay", week, day: index });
          setConfirm(null);
        }}
      />
    </>
  );
}
