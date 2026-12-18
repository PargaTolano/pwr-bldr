import type { ProgramContent, Week } from "@pwr-bldr/shared";
import { useState } from "react";
import { AddDayDialog, weekdaysAfter } from "./AddDayDialog";
import { Badge } from "./ui/badge";
import { ConfirmDialog } from "./ConfirmDialog";
import { dayLabel, DayCard, type PageEditing } from "./DayCard";
import { Icon } from "./Icon";
import { CollapsibleSection } from "./ui/collapsible-section";
import { useSection } from "./collapse";
import { type Sort, SortableList } from "./SortableList";
import { LIMITS } from "../lib/draftReducer";
import { progressTone, weekProgress, weekSummary } from "../lib/programSummary";
import { Button } from "./ui/button";

interface Props {
  program: ProgramContent;
  week: Week;
  index: number;
  editing?: PageEditing;
  sort?: Sort;
}

export function WeekView({ program, week, index, editing, sort }: Props) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(false);
  const useWeekdays = program.dayLabeling === "WEEKDAYS";
  const full = useWeekdays && (week.days.length >= 7 || weekdaysAfter(week.days).length === 0);
  const title = `Week ${index + 1}`;
  const sectionId = week.id ?? `week-${index}`;
  const { open, toggle } = useSection(sectionId);
  const progress = weekProgress(week);

  return (
    <section ref={sort?.ref} style={sort?.style} aria-label={title} className="flex flex-col gap-4">
      <CollapsibleSection
        name={title}
        open={open}
        onOpenChange={toggle}
        header={
          <div className="flex flex-wrap items-center gap-3 border-b border-border-color pb-2">
            {sort?.handle}
            <h2 className="text-h2 text-text">{title}</h2>
            <span className="text-body-sm text-text-muted max-md:hidden">{weekSummary(week)}</span>
            <span className="flex-1" />
            <Badge tone={progressTone(progress)}>
              {progress.done}/{progress.total} sets
            </Badge>
            {editing && (
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Duplicate ${title}`}
                  disabled={program.weeks.length >= LIMITS.weeks}
                  onClick={() => editing.dispatch({ type: "duplicateWeek", week: index })}
                >
                  <Icon.Copy />
                  <span className="max-md:sr-only">Duplicate week</span>
                </Button>
                <Button variant="danger" size="icon-sm" aria-label={`Remove ${title}`} onClick={() => setRemoving(true)}>
                  <Icon.Trash2 />
                </Button>
              </div>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-4 pt-4">
          {week.days.length === 0 && <p className="text-body text-text-muted">No days yet.</p>}
          <SortableList
            items={week.days}
            onMove={editing ? (from, to) => editing.dispatch({ type: "moveDay", week: index, from, to }) : undefined}
            label={(day, d) => dayLabel(program, day, d)}
          >
            {(day, d, daySort) => (
              <DayCard program={program} day={day} week={index} index={d} editing={editing} sort={daySort} />
            )}
          </SortableList>
          {editing && (
            <div className="space-y-1">
              <Button variant="ghost" size="sm" disabled={full} onClick={() => setAdding(true)}>
                <Icon.Plus />
                Add day
              </Button>
              {full && <p className="text-body-sm text-text-muted">This week is full. Add a new week instead.</p>}
            </div>
          )}
        </div>
      </CollapsibleSection>

      {adding && (
        <AddDayDialog
          days={week.days}
          useWeekdays={useWeekdays}
          onClose={() => setAdding(false)}
          onAdd={(dayType, weekday) => editing?.dispatch({ type: "addDay", week: index, dayType, weekday })}
        />
      )}
      <ConfirmDialog
        open={removing}
        title="Remove week?"
        description="Its days and blocks will be removed when you save. Later weeks are renumbered."
        confirmLabel="Remove week"
        onCancel={() => setRemoving(false)}
        onConfirm={() => {
          setRemoving(false);
          editing?.dispatch({ type: "removeWeek", week: index });
        }}
      />
    </section>
  );
}
