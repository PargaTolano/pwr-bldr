import type { Granularity, Period, ProgressMetric } from "@pwr-bldr/shared";
import { useCallback, useId, useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer } from "../ui/chart";
import { zeroTicks } from "../../lib/chartTicks";
import { axisLabels, formatPercentChange, periodHeading, spanLabel } from "../../lib/progressFormat";
import { formatMetric, formatTick, METRIC_LABEL, metricDescription, metricValue, plotValue, type Units } from "../../lib/progressMetrics";
import { Label } from "../ui/label";
import { NativeSelect, NativeSelectOption } from "../ui/native-select";
import { DASHBOARD_SELECT } from "./Filters";
import { ChartCard } from "./ChartCard";
import { barPath, BARS, MARGIN, X_AXIS, Y_AXIS, yAxisWidth } from "./chartParts";

const config: ChartConfig = { value: { label: "Value", color: "var(--primary)" } };

const change = (now: number | null, before: number | null) =>
  now === null || before === null || before === 0 ? null : ((now - before) / before) * 100;

const TOOLTIP_WIDTH = 178;

/**
 * Left edge of the tooltip in the plot: 24 px before the bar's band, or after it when there is no
 * room before, and never outside the plot.
 */
export function tooltipLeft(index: number, count: number, width: number, axis: number): number {
  const band = (width - axis - MARGIN.right) / count;
  const before = axis + index * band - 24 - TOOLTIP_WIDTH;
  const after = axis + (index + 1) * band + 24;
  return Math.max(0, before >= 0 ? before : Math.min(after, width - TOOLTIP_WIDTH));
}

interface BarProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  index?: number;
}

/** The metric histogram (FR-024): one bar per period; the tooltip opens on hover and on focus. */
export function MetricChart({
  periods,
  granularity,
  units,
  metrics,
  metric,
  onMetric,
}: {
  periods: Period[];
  granularity: Granularity;
  units: Units;
  metrics: ProgressMetric[];
  metric: ProgressMetric;
  onMetric: (metric: ProgressMetric) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const metricId = useId();
  // The bar shape must keep its identity between renders: a new function remounts every bar, and
  // a bar that has focus would lose it as soon as the tooltip opens.
  const latest = useRef({ periods, metric, granularity, units });
  latest.current = { periods, metric, granularity, units };
  const shape = useCallback((props: BarProps) => {
    const { x = 0, y = 0, width = 0, height = 0, index = 0 } = props;
    const { periods: list, metric: m, granularity: g, units: u } = latest.current;
    const period = list[index];
    if (!period) return <g />;
    return (
      <path
        d={barPath(x, y, width, Math.max(height, 0))}
        className="fill-primary hover:fill-primary-hover focus:fill-primary-hover"
        tabIndex={0}
        role="img"
        aria-label={`${periodHeading(period.start, g)}: ${formatMetric(metricValue(period, m), m, u)}`}
        onMouseEnter={() => setActive(index)}
        onMouseLeave={() => setActive(null)}
        onFocus={() => setActive(index)}
        onBlur={() => setActive(null)}
      />
    );
  }, []);
  // The chart is built once per data change, so opening the tooltip re-renders nothing in it: a
  // bar that has focus keeps it.
  const { chart, axis } = useMemo(() => {
    const labels = axisLabels(periods.map((p) => p.start), granularity);
    const data = periods.map((p, i) => ({ label: labels[i], value: plotValue(metricValue(p, metric), metric, units) }));
    const max = Math.max(...data.map((d) => d.value ?? 0));
    const ticks = zeroTicks(max, metric === "time" ? "time" : metric === "reps" ? "count" : "number");
    const format = (value: number) => formatTick(value, metric, units);
    const axis = yAxisWidth(ticks.map(format));
    const chart = (
      <ChartContainer config={config} className="aspect-auto h-50 w-full md:h-60">
        <BarChart accessibilityLayer={false} data={data} margin={MARGIN} {...BARS}>
          <CartesianGrid vertical={false} stroke="var(--border-color)" />
          <XAxis {...X_AXIS} />
          <YAxis {...Y_AXIS} width={axis} ticks={ticks} domain={[0, ticks[ticks.length - 1]!]} tickFormatter={format} />
          <Bar
            dataKey="value"
            isAnimationActive={false}
            shape={shape}
          />
        </BarChart>
      </ChartContainer>
    );
    return { chart, axis };
  }, [periods, granularity, metric, units, shape]);
  const tip = active === null ? null : periods[active];
  const tipValue = tip ? metricValue(tip, metric) : null;
  const previous = active !== null && active > 0 ? periods[active - 1] : undefined;
  const description = metricDescription(metric, units);
  const row = "flex items-start justify-between gap-4";
  return (
    <ChartCard
      slot="chart-metric"
      title={`${METRIC_LABEL[metric]} by ${granularity}`}
      subtitle={
        granularity === "week" ? (
          <>
            <span className="max-md:hidden">{description.long}</span>
            <span className="md:hidden">{description.short}</span>
          </>
        ) : (
          spanLabel(periods, granularity)
        )
      }
      action={
        <div className="flex flex-col gap-2">
          <Label htmlFor={metricId}>Metric</Label>
          <NativeSelect
            className={`${DASHBOARD_SELECT} w-full md:w-45`}
            id={metricId}
            value={metric}
            onChange={(e) => onMetric(e.target.value as ProgressMetric)}
          >
            {metrics.map((m) => (
              <NativeSelectOption key={m} value={m}>
                {METRIC_LABEL[m]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      }
    >
      <div ref={plot} className="relative">
        {chart}
        {tip && (
          <div
            role="tooltip"
            data-slot="chart-tooltip"
            style={{ left: tooltipLeft(active!, periods.length, plot.current?.clientWidth ?? 0, axis), width: TOOLTIP_WIDTH }}
            className="pointer-events-none absolute top-7 flex flex-col gap-1 rounded-md border border-border-color bg-surface-raised px-3 py-2 shadow-menu"
          >
            <span className="text-caption text-text-muted">{periodHeading(tip.start, granularity)}</span>
            {[
              [metric === "volume" ? "Volume" : METRIC_LABEL[metric], formatMetric(tipValue, metric, units)],
              ["vs previous", formatPercentChange(change(tipValue, previous ? metricValue(previous, metric) : null))],
              ["Sets", String(tip.completed + tip.attempted)],
            ].map(([label, value]) => (
              <span key={label} className={row}>
                <span className="text-body-sm text-text-muted">{label}</span>
                <span className="text-code whitespace-nowrap text-text">{value}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </ChartCard>
  );
}
