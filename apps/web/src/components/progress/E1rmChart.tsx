import { fromKg, type Granularity, type Period } from "@pwr-bldr/shared";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer } from "../ui/chart";
import { lineTicks } from "../../lib/chartTicks";
import { axisLabels, DASH, formatWeight } from "../../lib/progressFormat";
import type { Units } from "../../lib/progressMetrics";
import { ChartCard, Legend } from "./ChartCard";
import { DOT, LINE_MARGIN, LINE_WIDTH, PLOT_TEXT, X_AXIS, Y_AXIS, yAxisWidth } from "./chartParts";

const config: ChartConfig = { e1rm: { label: "Estimated 1RM", color: "var(--primary)" } };

/** "Estimated 1RM": the best set per period, the window's best labelled, gaps for empty periods. */
export function E1rmChart({ periods, granularity, units, exercise }: { periods: Period[]; granularity: Granularity; units: Units; exercise: string }) {
  const labels = axisLabels(periods.map((p) => p.start), granularity);
  const data = periods.map((p, i) => ({
    label: labels[i],
    e1rm: p.e1rm === null ? null : Math.round(fromKg(p.e1rm, units.weight) * 10) / 10,
  }));
  const values = data.flatMap((d) => (d.e1rm === null ? [] : [d.e1rm]));
  const best = Math.max(...values);
  const bestIndex = data.findIndex((d) => d.e1rm === best);
  const bestText = `Best ${formatWeight(periods[bestIndex]?.e1rm, units.weight)}`;
  const ticks = lineTicks(Math.min(...values), best);
  const anchor = bestIndex === data.length - 1 ? "end" : bestIndex === 0 ? "start" : "middle";
  return (
    <ChartCard
      slot="chart-e1rm"
      title="Estimated 1RM"
      subtitle={
        <>
          <span className="max-md:hidden">{`Best set per ${granularity} · ${exercise}`}</span>
          <span className="md:hidden">{`Best set per ${granularity}, ${units.weight}`}</span>
        </>
      }
      legend={<Legend className="max-md:hidden" items={[{ label: `Est. 1RM (${units.weight})`, className: "bg-primary" }]} />}
    >
      <div role="img" aria-label={`Estimated 1RM by period. ${values.length ? bestText : `Best ${DASH}`}.`}>
        <ChartContainer config={config} className={`aspect-auto h-50 md:h-60 ${LINE_WIDTH}`}>
          <LineChart accessibilityLayer={false} data={data} margin={LINE_MARGIN}>
            <CartesianGrid vertical={false} stroke="var(--border-color)" />
            <XAxis {...X_AXIS} />
            <YAxis {...Y_AXIS} width={yAxisWidth(ticks.map(String))} ticks={ticks} domain={[ticks[0]!, ticks[ticks.length - 1]!]} />
            <Line
              dataKey="e1rm"
              type="monotone"
              stroke="var(--primary)"
              strokeWidth={2}
              connectNulls={false}
              isAnimationActive={false}
              dot={(props: { cx?: number; cy?: number; index?: number; key?: React.Key | null }) => {
                const { cx, cy, index } = props;
                const key = props.key ?? index;
                if (typeof cx !== "number" || typeof cy !== "number") return <g key={key} />;
                return (
                  <g key={key}>
                    <circle {...DOT} cx={cx} cy={cy} />
                    {index === bestIndex && (
                      <text x={cx} y={cy - 16} dy="0.355em" textAnchor={anchor} className={PLOT_TEXT} fill="var(--text)">
                        {bestText}
                      </text>
                    )}
                  </g>
                );
              }}
            />
          </LineChart>
        </ChartContainer>
      </div>
    </ChartCard>
  );
}
