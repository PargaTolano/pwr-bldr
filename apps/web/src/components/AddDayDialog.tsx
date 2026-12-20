import { type Day, type DayType, type Weekday, WEEKDAYS } from "@pwr-bldr/shared";
import { useState } from "react";
import { Button } from "./ui/button";
import { Modal } from "./Modal";
import { Field } from "./Field";
import { NativeSelect } from "./ui/native-select";

export const WEEKDAY_NAMES: Record<Weekday, string> = {
  MON: "Monday",
  TUE: "Tuesday",
  WED: "Wednesday",
  THU: "Thursday",
  FRI: "Friday",
  SAT: "Saturday",
  SUN: "Sunday",
};

/** Weekdays still free after the week's latest day. */
export function weekdaysAfter(days: Day[]): Weekday[] {
  const last = Math.max(-1, ...days.map((d) => (d.weekday ? WEEKDAYS.indexOf(d.weekday) : -1)));
  return WEEKDAYS.slice(last + 1);
}

interface Props {
  days: Day[];
  useWeekdays: boolean;
  onClose: () => void;
  onAdd: (dayType: DayType, weekday: Weekday | null) => void;
}

export function AddDayDialog({ days, useWeekdays, onClose, onAdd }: Props) {
  const free = weekdaysAfter(days);
  const [dayType, setDayType] = useState<DayType>("TRAINING");
  const [weekday, setWeekday] = useState<Weekday | null>(free[0] ?? null);

  return (
    <Modal
      open
      onClose={onClose}
      title="Add day"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              onAdd(dayType, useWeekdays ? weekday : null);
              onClose();
            }}
          >
            Add day
          </Button>
        </>
      }
    >
      <Field label="Type">
        {(props) => (
          <NativeSelect {...props} className="w-full" value={dayType} onChange={(e) => setDayType(e.target.value as DayType)}>
            <option value="TRAINING">Training day</option>
            <option value="REST">Rest day</option>
          </NativeSelect>
        )}
      </Field>
      {useWeekdays && (
        <Field label="Weekday">
          {(props) => (
            <NativeSelect
              {...props}
              className="w-full"
              value={weekday ?? ""}
              onChange={(e) => setWeekday(e.target.value as Weekday)}
            >
              {free.map((day) => (
                <option key={day} value={day}>
                  {WEEKDAY_NAMES[day]}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      )}
    </Modal>
  );
}
