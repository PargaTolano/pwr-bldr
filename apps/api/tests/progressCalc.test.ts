import { describe, expect, it } from "vitest";
import {
  buildPeriods,
  calculateProgress,
  localDate,
  metricsFor,
  type PerformedSet,
  periodStart,
  toPerformedSet,
} from "../src/lib/calc/progress";
import { estimateOneRepMax } from "../src/lib/calc/oneRepMax";

const e1 = (weight: number, reps: number) => estimateOneRepMax(weight, reps).oneRepMax;
const base = { programId: "p", exerciseId: "e" };

function set(
  at: string,
  status: PerformedSet["status"],
  over: Partial<PerformedSet> = {},
): PerformedSet {
  return {
    ...base,
    status,
    performedAt: new Date(`${at}T12:00:00Z`),
    reps: null,
    weightKg: null,
    distanceM: null,
    timeS: null,
    powerW: null,
    rpe: null,
    prescribedRpe: null,
    ...over,
  };
}

/** Hand-calculated fixture; the numbers in the tests below follow from it. */
const fixture: PerformedSet[] = [
  set("2026-11-30", "COMPLETED", { reps: 5, weightKg: 100 }), // previous window
  set("2026-11-30", "ATTEMPTED", { reps: 5, weightKg: 100 }), // previous window
  set("2026-12-01", "COMPLETED", { reps: 5, weightKg: 100, rpe: 8, prescribedRpe: 7 }),
  set("2026-12-01", "COMPLETED", { reps: 5, weightKg: 100, rpe: 9, prescribedRpe: 7 }),
  set("2026-12-08", "COMPLETED", { reps: 3, weightKg: 110, rpe: 8, prescribedRpe: 8 }),
  set("2026-12-08", "ATTEMPTED", { reps: 3, weightKg: 120, rpe: 10, prescribedRpe: 8 }),
  set("2026-12-15", "COMPLETED", { reps: 5, weightKg: 90, rpe: 7, prescribedRpe: 7 }),
  set("2026-12-16", "COMPLETED", { reps: 8 }),
];
const query = {
  exerciseId: "e",
  granularity: "week" as const,
  from: "2026-12-01",
  to: "2026-12-20",
  all: false,
  timeZone: "UTC",
};

describe("performed values (FR-008)", () => {
  const columns = [
    { id: "r", type: "REPS" as const },
    { id: "w", type: "WEIGHT" as const },
    { id: "x", type: "RPE" as const },
  ];
  const row = (status: "COMPLETED" | "ATTEMPTED" | "PENDING", performed: Record<string, number | null> = {}) => ({
    ...base,
    status,
    performedAt: new Date("2026-12-01T10:00:00Z"),
    values: { r: { value: 5 }, w: { value: 100 }, x: { value: 8 } },
    performed,
    columns,
  });

  it("falls back to the planned value on a Completed set only", () => {
    expect(toPerformedSet(row("COMPLETED"))).toMatchObject({ reps: 5, weightKg: 100, rpe: 8, prescribedRpe: 8 });
    expect(toPerformedSet(row("ATTEMPTED"))).toMatchObject({ reps: null, weightKg: null, rpe: null, prescribedRpe: 8 });
  });

  it("prefers the performed value", () => {
    expect(toPerformedSet(row("COMPLETED", { r: 4, w: 102.5 }))).toMatchObject({ reps: 4, weightKg: 102.5 });
    expect(toPerformedSet(row("ATTEMPTED", { r: 3 }))).toMatchObject({ reps: 3, weightKg: null });
  });

  it("ignores Pending sets and sets without a date", () => {
    expect(toPerformedSet(row("PENDING"))).toBeNull();
    expect(toPerformedSet({ ...row("COMPLETED"), performedAt: null })).toBeNull();
  });
});

describe("local dates, weeks and months", () => {
  it("uses the time zone for the calendar day", () => {
    const instant = new Date("2026-12-01T23:30:00Z");
    expect(localDate(instant, "UTC")).toBe("2026-12-01");
    expect(localDate(instant, "America/Los_Angeles")).toBe("2026-12-01");
    expect(localDate(instant, "Pacific/Auckland")).toBe("2026-12-02");
  });

  it("starts weeks on Monday and months on the first", () => {
    expect(periodStart("2026-12-20", "week")).toBe("2026-12-14"); // Sunday
    expect(periodStart("2026-12-14", "week")).toBe("2026-12-14"); // Monday
    expect(periodStart("2026-12-20", "month")).toBe("2026-12-01");
    expect(periodStart("2026-12-20", "day")).toBe("2026-12-20");
  });
});

describe("periods", () => {
  const response = calculateProgress(fixture, query);

  it("returns every week in the window, oldest first, with empty ones as null", () => {
    expect(response.periods.map((p) => p.start)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
    const gap = buildPeriods(fixture, { from: "2026-12-01", to: "2026-12-27" }, "week", "UTC");
    expect(gap.map((p) => p.start)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21"]);
    expect(gap[3]).toMatchObject({ sessions: 0, completed: 0, attempted: 0, e1rm: null, volumeKg: null, topSet: null });
  });

  it("computes each period's values", () => {
    const [first, second, third] = response.periods;
    expect(first).toMatchObject({ sessions: 1, completed: 2, attempted: 0, volumeKg: 1000, totalReps: 10 });
    expect(first!.e1rm).toBe(e1(100, 5));
    expect(second).toMatchObject({ sessions: 1, completed: 1, attempted: 1, volumeKg: 690, topSet: { weightKg: 120, reps: 3 } });
    expect(second!.e1rm).toBe(e1(120, 3));
    expect(third).toMatchObject({ sessions: 2, completed: 2, volumeKg: 450, totalReps: 13, topSet: { weightKg: 90, reps: 5 } });
    expect(third!.e1rm).toBe(e1(90, 5));
  });

  it("computes volumeChange against the previous period, null when either is missing", () => {
    expect(response.periods.map((p) => p.volumeChange)).toEqual([null, -31, -34.8]);
  });

  it("sums volume only over sets with both reps and weight, and ignores reps-only sets for e1rm", () => {
    const only = buildPeriods([set("2026-12-16", "COMPLETED", { reps: 8 })], { from: "2026-12-14", to: "2026-12-20" }, "week", "UTC");
    expect(only[0]).toMatchObject({ volumeKg: null, e1rm: null, totalReps: 8, topSet: null });
  });

  it("gives Est. 1RM only for 1 to 20 reps and a positive weight", () => {
    const sets = [
      set("2026-12-14", "COMPLETED", { reps: 21, weightKg: 50 }),
      set("2026-12-14", "COMPLETED", { reps: 5, weightKg: 0 }),
    ];
    expect(buildPeriods(sets, { from: "2026-12-14", to: "2026-12-14" }, "day", "UTC")[0]!.e1rm).toBeNull();
  });

  it("breaks top-set ties toward more reps", () => {
    const sets = [
      set("2026-12-14", "COMPLETED", { reps: 3, weightKg: 100 }),
      set("2026-12-14", "COMPLETED", { reps: 5, weightKg: 100 }),
    ];
    expect(buildPeriods(sets, { from: "2026-12-14", to: "2026-12-14" }, "day", "UTC")[0]!.topSet).toEqual({
      weightKg: 100,
      reps: 5,
    });
  });

  it("sums reps, distance and time and averages power", () => {
    const sets = [
      set("2026-12-14", "COMPLETED", { reps: 10, distanceM: 100, timeS: 30, powerW: 200 }),
      set("2026-12-14", "COMPLETED", { reps: 5, distanceM: 50, timeS: 20, powerW: 300 }),
      set("2026-12-14", "COMPLETED", { reps: 1 }),
    ];
    expect(buildPeriods(sets, { from: "2026-12-14", to: "2026-12-14" }, "day", "UTC")[0]).toMatchObject({
      totalReps: 16,
      distanceM: 150,
      timeS: 50,
      powerW: 250,
    });
  });

  it("flags the period that holds `to` before its last day as partial", () => {
    const partial = calculateProgress(fixture, { ...query, to: "2026-12-18" });
    expect(partial.periods.map((p) => p.partial)).toEqual([false, false, true]);
    expect(response.periods.every((p) => !p.partial)).toBe(true);
  });

  it("supports day and month granularity", () => {
    const days = calculateProgress(fixture, { ...query, granularity: "day", from: "2026-12-14", to: "2026-12-17" });
    expect(days.periods.map((p) => p.start)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"]);
    expect(days.periods.map((p) => p.completed)).toEqual([0, 1, 1, 0]);
    const months = calculateProgress(fixture, { ...query, granularity: "month", from: "2026-11-20" });
    expect(months.periods.map((p) => p.start)).toEqual(["2026-11-01", "2026-12-01"]);
    expect(months.periods[0]).toMatchObject({ completed: 1, attempted: 1 });
    expect(months.periods[1]).toMatchObject({ completed: 5, attempted: 1 });
  });

  it("counts sessions as distinct local days in the time zone", () => {
    const sets = [
      set("2026-12-14", "COMPLETED", { performedAt: new Date("2026-12-14T23:00:00Z") }),
      set("2026-12-14", "COMPLETED", { performedAt: new Date("2026-12-15T01:00:00Z") }),
    ];
    const window = { from: "2026-12-14", to: "2026-12-16" };
    expect(buildPeriods(sets, window, "week", "UTC")[0]!.sessions).toBe(2);
    expect(buildPeriods(sets, window, "week", "America/Los_Angeles")[0]!.sessions).toBe(1);
  });
});

describe("windows", () => {
  it("makes the previous window the same length, ending the day before from", () => {
    const { window } = calculateProgress(fixture, query);
    expect(window).toEqual({ from: "2026-12-01", to: "2026-12-20", previous: { from: "2026-11-11", to: "2026-11-30" } });
  });

  it("starts All at the first performed date and has no previous window", () => {
    const { window, summary } = calculateProgress(fixture, { ...query, all: true, from: undefined });
    expect(window).toEqual({ from: "2026-11-30", to: "2026-12-20", previous: null });
    // The 1RM change runs inside the window, so it does not need a previous one (FR-016).
    expect(summary.e1rmChange).toBe(Math.round((e1(90, 5) - e1(100, 5)) * 10) / 10);
    expect(summary.volumeChange).toBeNull();
    expect(summary.completionChange).toBeNull();
  });

  it("returns zero counts and null values for a window with no sets", () => {
    const empty = calculateProgress(fixture, { ...query, from: "2026-01-05", to: "2026-01-18" });
    expect(empty.summary).toMatchObject({ sessions: 0, completed: 0, performed: 0, e1rm: null, volumeKg: null, completionRate: null });
    expect(empty.periods.length).toBe(2);
  });
});

describe("summary", () => {
  const { summary } = calculateProgress(fixture, query);

  it("counts sessions and sets", () => {
    expect(summary).toMatchObject({ sessions: 4, completed: 5, performed: 6 });
  });

  it("takes e1rm from the best period and the change from the first to the last period with data", () => {
    expect(summary.e1rm).toBe(e1(120, 3));
    expect(summary.e1rm!).toBeGreaterThan(e1(90, 5)); // a later period is weaker than the best
    expect(summary.e1rmChange).toBe(Math.round((e1(90, 5) - e1(100, 5)) * 10) / 10);
  });

  it("gives volume and its percentage change against the previous window", () => {
    expect(summary.volumeKg).toBe(2140);
    expect(summary.volumeChange).toBe(114);
  });

  it("gives the completion rate and its change in points", () => {
    expect(summary.completionRate).toBe(83.3);
    expect(summary.completionChange).toBe(33.3);
  });

  it("averages RPE over the sets that have both performed and prescribed", () => {
    expect(summary.rpe).toBe(8.4);
    expect(summary.prescribedRpe).toBe(7.4);
  });

  it("has a null volume change when the previous window has no volume", () => {
    const r = calculateProgress(fixture.slice(2), query);
    expect(r.summary.volumeChange).toBeNull();
    expect(r.periods[0]!.volumeChange).toBeNull();
  });
});

describe("metric options", () => {
  it("offers metrics only for columns that exist", () => {
    expect(metricsFor(new Set(["REPS", "WEIGHT", "RPE"]))).toEqual(["volume", "topSet", "reps"]);
    expect(metricsFor(new Set(["REPS"]))).toEqual(["reps"]);
    expect(metricsFor(new Set(["TIME", "DISTANCE", "POWER"]))).toEqual(["distance", "time", "power"]);
    expect(metricsFor(new Set(["WEIGHT"]))).toEqual([]);
  });
});

describe("performance (SC)", () => {
  it("calculates a year of daily training quickly", () => {
    const sets: PerformedSet[] = [];
    const start = Date.parse("2026-01-01T12:00:00Z");
    for (let day = 0; day < 365; day++) {
      for (let s = 0; s < 5; s++) {
        sets.push({ ...set("2026-01-01", "COMPLETED", { reps: 5, weightKg: 100 + (day % 20), rpe: 8, prescribedRpe: 8 }), performedAt: new Date(start + day * 86_400_000) });
      }
    }
    const began = performance.now();
    const r = calculateProgress(sets, { ...query, granularity: "day", from: "2026-01-01", to: "2026-12-31" });
    expect(r.periods.length).toBe(365);
    expect(performance.now() - began).toBeLessThan(1000);
  });
});
