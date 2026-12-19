import type { ProgramContent, Week } from "@pwr-bldr/shared";
import { useState } from "react";
import { AddDayDialog, weekdaysAfter } from "./AddDayDialog";
import { ProgressPill } from "./ProgressPill";
import { ConfirmDialog } from "./ConfirmDialog";
import { dayLabel, DayCard, type PageEditing } from "./DayCard";
import { Icon } from "./Icon";
import { CollapsibleSection } from "./ui/collapsible-section";
import { useSection } from "./collapse";
import { type Sort, SortableList } from "./SortableList";
import { LIMITS } from "../lib/draftReducer";
import { weekProgress, weekSummary } from "../lib/programSummary";
import { Button } from "./ui/button";
import { IconButton } from "./ui/icon-button";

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

  // Design "Week 1": card (surface-sunken, border, radius 12); header 64 px, padding 0/16 (0/12
  // below 768 px), gap 12; days in a column, gap 12, padding 0/16/16/16 (0/8/8/8 below 768 px).
  return (
    <>
      <CollapsibleSection
        ref={sort?.ref}
        style={sort?.style}
        aria-label={title}
        data-slot="week-card"
        className="flex flex-col rounded-lg border border-border-color bg-surface-sunken"
        name={title}
        open={open}
        onOpenChange={toggle}
        header={(chevron) => (
          <div data-slot="week-header" className="flex h-16 items-center gap-3 px-3 md:px-4">
            {chevron}
            {sort?.handle && <span className="contents max-md:hidden">{sort.handle}</span>}
            <h2 className="shrink-0 text-h2 text-text">{title}</h2>
            <span className="min-w-0 truncate text-code text-text-muted max-md:hidden">{weekSummary(week)}</span>
            <span className="flex-1" />
            <ProgressPill progress={progress} unit="sets" />
            {editing && (
              <>
                <Button
                  variant="secondary"
                  aria-label={`Duplicate ${title}`}
                  disabled={program.weeks.length >= LIMITS.weeks}
                  onClick={() => editing.dispatch({ type: "duplicateWeek", week: index })}
                >
                  <Icon.Copy />
                  <span className="max-md:sr-only">Duplicate week</span>
                </Button>
                <IconButton tone="danger" aria-label={`Remove ${title}`} onClick={() => setRemoving(true)}>
                  <Icon.Trash />
                </IconButton>
              </>
            )}
          </div>
        )}
      >
        <div className="flex flex-col gap-3 px-2 pb-2 md:px-4 md:pb-4">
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
            <div className="flex flex-col items-start gap-1">
              <Button variant="ghost" disabled={full} onClick={() => setAdding(true)}>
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
    </>
  );
}
