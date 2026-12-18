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
import { CollapsibleSection } from "./ui/collapsible-section";
import { Icon } from "./Icon";
import { useSection } from "./collapse";
import { dayProgress, daySummary, progressTone } from "../lib/programSummary";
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

  const sectionId = day.id ?? `day-${week}-${index}`;
  const { open, toggle } = useSection(sectionId);
  const progress = dayProgress(day);

  return (
    <section ref={sort?.ref} style={sort?.style} aria-label={label} className="flex flex-col gap-3 border-l-2 border-border-color pl-4">
      <CollapsibleSection
        name={label}
        open={open}
        onOpenChange={toggle}
        header={
          <div className="flex flex-wrap items-center gap-2">
            {sort?.handle}
            <h3 className="text-h3 text-text">{label}</h3>
            <Badge tone="neutral">{rest ? "Rest day" : "Training day"}</Badge>
            <span className="text-body-sm text-text-muted max-md:hidden">{rest ? "" : daySummary(day)}</span>
            <span className="flex-1" />
            {progress && (
              <Badge tone={progressTone(progress)} className="max-md:hidden">
                {progress.done}/{progress.total} sets
              </Badge>
            )}
            {editing && (
              <div className="flex flex-wrap items-center gap-2">
                {useWeekdays && (
                  <NativeSelect
                    className="h-7 w-36"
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
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (rest) editing.dispatch({ type: "setDayType", week, day: index, dayType: "TRAINING" });
                    else if (day.blocks.length > 0) setConfirm("rest");
                    else toRest();
                  }}
                >
                  {rest ? "Make training day" : "Make rest day"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Duplicate ${label}`}
                  aria-describedby={cannotDuplicate ? reasonId : undefined}
                  disabled={cannotDuplicate}
                  onClick={() => editing.dispatch({ type: "duplicateDay", week, day: index })}
                >
                  <Icon.Copy />
                  <span className="max-md:sr-only">Duplicate day</span>
                </Button>
                {cannotDuplicate && (
                  <span id={reasonId} className="text-body-sm text-text-muted">
                    {noWeekday ? "This week has no free weekday after this day." : "This week is full."}
                  </span>
                )}
                <Button variant="danger" size="icon-sm" aria-label={`Remove ${label}`} onClick={() => setConfirm("remove")}>
                  <Icon.Trash2 />
                </Button>
              </div>
            )}
          </div>
        }
      >
      <div className="flex flex-col gap-3 pt-3">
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
        <Button size="sm" variant="outline" onClick={() => setAddingBlock(true)}>
          Add new block
        </Button>
      )}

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
      </div>
      </CollapsibleSection>
    </section>
  );
}
