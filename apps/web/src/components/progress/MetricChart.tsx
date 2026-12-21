import type { Granularity, Period, ProgressMetric } from "@pwr-bldr/shared";
import { useCallback, useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer } from "../ui/chart";
import { DASH, formatPercentChange, periodHeading, periodLabel } from "../../lib/progressFormat";
import { formatMetric, METRIC_LABEL, metricValue, plotValue, type Units } from "../../lib/progressMetrics";
import { NativeSelect, NativeSelectOption } from "../ui/native-select";
import { ChartCard } from "./ChartCard";

const config: ChartConfig = { value: { label: "Value", color: "var(--primary)" } };

const change = (now: number | null, before: number | null) =>
  now === null || before === null || before === 0 ? null : ((now - before) / before) * 100;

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
      <rect
        x={x}
        y={y}
        width={width}
        height={Math.max(height, 0)}
        rx={4}
        fill="var(--primary)"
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
  const chart = useMemo(() => {
    const data = periods.map((p) => ({ label: periodLabel(p.start, granularity), value: plotValue(metricValue(p, metric), metric, units) }));
    return (
      <ChartContainer config={config} className="aspect-auto h-50 w-full md:h-60">
        <BarChart accessibilityLayer={false} data={data} margin={{ top: 16, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border-color)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} stroke="var(--text-muted)" />
          <YAxis width={48} tickLine={false} axisLine={false} stroke="var(--text-muted)" />
          <Bar
            dataKey="value"
            fill="var(--primary)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
            shape={shape}
          />
        </BarChart>
      </ChartContainer>
    );
  }, [periods, granularity, metric, units, shape]);
  const tip = active === null ? null : periods[active];
  const tipValue = tip ? metricValue(tip, metric) : null;
  const previous = active !== null && active > 0 ? periods[active - 1] : undefined;
  return (
    <ChartCard
      slot="chart-metric"
      title={METRIC_LABEL[metric]}
      subtitle={`By ${granularity}`}
      action={
        <div className="flex flex-col gap-2">
          <span aria-hidden="true" className="text-caption text-text-muted">
            Metric
          </span>
          <NativeSelect
            className="w-full md:w-45 [&_[data-slot=native-select-icon]]:text-text"
            aria-label="Metric"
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
      <div className="relative">
        {chart}
        {tip && (
          <div
            role="tooltip"
            data-slot="chart-tooltip"
            className="pointer-events-none absolute top-2 right-2 flex w-44.5 flex-col gap-1 rounded-md border border-border-color bg-surface-raised px-3 py-2 shadow-menu"
          >
            <span className="text-caption text-text-muted">{periodHeading(tip.start, granularity)}</span>
            <span className="text-body-strong text-text">{formatMetric(tipValue, metric, units)}</span>
            <span className="text-body-sm text-text-muted">
              vs previous{" "}
              {formatPercentChange(change(tipValue, previous ? metricValue(previous, metric) : null)) || DASH}
            </span>
            <span className="text-body-sm text-text-muted">
              Sets {tip.completed + tip.attempted}
            </span>
          </div>
        )}
      </div>
    </ChartCard>
  );
}
