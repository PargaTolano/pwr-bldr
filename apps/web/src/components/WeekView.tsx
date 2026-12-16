import type { ProgramContent, Week } from "@pwr-bldr/shared";
import { useState } from "react";
import { AddDayDialog, weekdaysAfter } from "./AddDayDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import { DayCard, type PageEditing } from "./DayCard";
import { Button } from "./ui/button";

interface Props {
  program: ProgramContent;
  week: Week;
  index: number;
  editing?: PageEditing;
}

export function WeekView({ program, week, index, editing }: Props) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(false);
  const useWeekdays = program.dayLabeling === "WEEKDAYS";
  const full = useWeekdays && (week.days.length >= 7 || weekdaysAfter(week.days).length === 0);
  const title = `Week ${index + 1}`;

  return (
    <section aria-label={title} className="space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        {editing && (
          <Button size="sm" variant="ghost" aria-label={`Remove ${title}`} onClick={() => setRemoving(true)}>
            Remove week
          </Button>
        )}
      </div>
      {week.days.length === 0 && <p className="text-sm text-muted-foreground">No days yet.</p>}
      {week.days.map((day, d) => (
        <DayCard key={day.id ?? d} program={program} day={day} week={index} index={d} editing={editing} />
      ))}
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
