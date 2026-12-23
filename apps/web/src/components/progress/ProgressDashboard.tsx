import type { ProgressMetric } from "@pwr-bldr/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { ApiError } from "../../api/client";
import { browserTimeZone, type ProgressRequest, useProgress, useProgressExercises } from "../../api/progress";
import { useUnits } from "../../lib/displayPreferences";
import { friendlyMessage } from "../../lib/errorMessages";
import { shortSummaryLine, summaryLine } from "../../lib/progressFormat";
import { METRIC_LABEL } from "../../lib/progressMetrics";
import {
  type DashboardState,
  localToday,
  type Range,
  readState,
  resolveRange,
  windowError,
  writeState,
} from "../../lib/progressWindow";
import { UnitSelectors } from "../UnitSelectors";
import { BreakdownTable } from "./BreakdownTable";
import { E1rmChart } from "./E1rmChart";
import { EffortChart } from "./EffortChart";
import { Filters } from "./Filters";
import { MetricChart } from "./MetricChart";
import { OutcomesChart } from "./OutcomesChart";
import { ProgressEmpty } from "./ProgressEmpty";
import { StatTiles } from "./StatTiles";

const Skeleton = ({ className }: { className: string }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-lg bg-surface-raised ${className}`} />
);

/**
 * The dashboard body, shared by the user's own view and a coach's view of a trainee (US6). The page
 * supplies the title block and any notice; everything else is here. It only reads data.
 */
export function ProgressDashboard({
  traineeId,
  title,
  back,
  onTrainee,
}: {
  traineeId?: string;
  title: ReactNode;
  back?: ReactNode;
  onTrainee?: (trainee: { handle: string; deleted: boolean } | undefined) => void;
}) {
  const [params, setParams] = useSearchParams();
  const today = localToday();
  const timeZone = browserTimeZone();
  const state = readState(params, today);
  const units = useUnits("METRIC");
  const [metricChoice, setMetric] = useState<ProgressMetric>("volume");

  const exercises = useProgressExercises(traineeId);
  const options = exercises.data?.exercises ?? [];
  const exerciseId = state.exercise && options.some((o) => o.exerciseId === state.exercise) ? state.exercise : (options[0]?.exerciseId ?? null);
  const option = options.find((o) => o.exerciseId === exerciseId);

  const all = state.range === "All";
  const fromError = windowError(state.from, state.to, all, timeZone);

  // From >= To keeps the last valid window on screen (FR-012).
  const lastValid = useRef<{ from: string; to: string; all: boolean } | null>(null);
  if (!fromError) lastValid.current = { from: state.from, to: state.to, all };
  const win = lastValid.current;

  const request: ProgressRequest | null =
    exerciseId && win
      ? { exerciseId, granularity: state.granularity, from: win.all ? undefined : win.from, to: win.to, all: win.all, timeZone }
      : null;
  const progress = useProgress(request, traineeId);
  const trainee = progress.data?.trainee ?? exercises.data?.trainee;
  useEffect(() => onTrainee?.(trainee), [trainee?.handle, trainee?.deleted]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (patch: Partial<DashboardState>) => {
    const next = { ...state, exercise: exerciseId, ...patch };
    setParams(writeState(next), { replace: true });
  };
  const setRange = (range: Range) => {
    const r = resolveRange(range, today);
    change({ range, from: r.from ?? "", to: r.to });
  };

  const metrics = option?.metrics ?? [];
  const metric = metrics.includes(metricChoice) ? metricChoice : (metrics[0] ?? "volume");

  const data = progress.data;
  const body = (() => {
    if (exercises.isPending || (request && progress.isPending)) {
      return (
        <div data-slot="progress-loading" aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      );
    }
    const failed = exercises.error ?? progress.error;
    if (failed) {
      if (failed instanceof ApiError && failed.status === 404 && traineeId) return null;
      return (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(failed, "load the progress")}
        </p>
      );
    }
    if (options.length === 0) return <ProgressEmpty />;
    if (!data) return null;
    if (data.summary.performed === 0) {
      return <ProgressEmpty onShowAll={all ? undefined : () => setRange("All")} />;
    }
    return (
      <>
        <StatTiles summary={data.summary} units={units} range={state.range} />
        <E1rmChart periods={data.periods} granularity={state.granularity} units={units} exercise={option?.name ?? ""} />
        <MetricChart
          periods={data.periods}
          granularity={state.granularity}
          units={units}
          metrics={metrics}
          metric={metric}
          onMetric={setMetric}
        />
        <div data-slot="execution" className="flex flex-col gap-4 md:gap-6 lg:flex-row">
          <OutcomesChart periods={data.periods} granularity={state.granularity} />
          <EffortChart periods={data.periods} granularity={state.granularity} />
        </div>
        <BreakdownTable periods={data.periods} granularity={state.granularity} units={units} />
      </>
    );
  })();

  return (
    <div data-slot="progress-dashboard" className="flex flex-col gap-4 md:gap-6">
      <div data-slot="page-header" className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between md:gap-0">
        <div className="flex min-w-0 flex-1 flex-col gap-2 md:gap-1">
          {back}
          {title}
          {data && win && (
            <p className="text-body text-text-muted">
              <span className="max-md:hidden">{summaryLine(data.summary, data.window.from, data.window.to)}</span>
              <span className="md:hidden">{shortSummaryLine(data.summary, data.window.from, data.window.to)}</span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <UnitSelectors unitSystem="METRIC" />
        </div>
      </div>
      <Filters
        exercises={options}
        exercise={exerciseId}
        granularity={state.granularity}
        from={state.from}
        to={state.to}
        range={state.range}
        fromError={fromError}
        onExercise={(id) => change({ exercise: id })}
        onGranularity={(granularity) => change({ granularity })}
        onFrom={(from) => change({ from, range: null })}
        onTo={(to) => change({ to, range: null })}
        onRange={setRange}
      />
      {body}
    </div>
  );
}

export { METRIC_LABEL };
