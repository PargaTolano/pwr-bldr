import type { ProgramContent, Week } from "@pwr-bldr/shared";
import { useState } from "react";
import { AddDayDialog, weekdaysAfter } from "./AddDayDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import { dayLabel, DayCard, type PageEditing } from "./DayCard";
import { type Sort, SortableList } from "./SortableList";
import { LIMITS } from "../lib/draftReducer";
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

  return (
    <section ref={sort?.ref} style={sort?.style} aria-label={title} className="space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-1">
        <div className="flex items-center gap-1">
          {sort?.handle}
          <h2 className="text-lg font-semibold">{title}</h2>
        </div>
        {editing && (
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Duplicate ${title}`}
              disabled={program.weeks.length >= LIMITS.weeks}
              onClick={() => editing.dispatch({ type: "duplicateWeek", week: index })}
            >
              Duplicate week
            </Button>
            <Button size="sm" variant="ghost" aria-label={`Remove ${title}`} onClick={() => setRemoving(true)}>
              Remove week
            </Button>
          </div>
        )}
      </div>
      {week.days.length === 0 && <p className="text-sm text-muted-foreground">No days yet.</p>}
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
          <Button size="sm" variant="outline" disabled={full} onClick={() => setAdding(true)}>
            Add day
          </Button>
          {full && <p className="text-xs text-muted-foreground">This week is full. Add a new week instead.</p>}
        </div>
      )}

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
