import type { Granularity, Period } from "@pwr-bldr/shared";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer } from "../ui/chart";
import { zeroTicks } from "../../lib/chartTicks";
import { axisLabels } from "../../lib/progressFormat";
import { ChartCard, Legend } from "./ChartCard";
import { BARS, MARGIN, X_AXIS, Y_AXIS } from "./chartParts";

const config: ChartConfig = {
  completed: { label: "Completed", color: "var(--primary)" },
  attempted: { label: "Attempted", color: "var(--warning)" },
};

/** "Set outcomes": Completed and Attempted per period (FR-027). Empty periods stay empty. */
export function OutcomesChart({ periods, granularity }: { periods: Period[]; granularity: Granularity }) {
  const labels = axisLabels(periods.map((p) => p.start), granularity);
  const data = periods.map((p, i) => ({
    label: labels[i],
    completed: p.completed || null,
    attempted: p.attempted || null,
  }));
  const ticks = zeroTicks(Math.max(...periods.map((p) => p.completed + p.attempted)), "count");
  // The drawn ring between the parts. It would cover the thin bars of a long window, so it goes there.
  const ring = periods.length > 20 ? 0 : 2;
  return (
    <ChartCard
      slot="chart-outcomes"
      title="Set outcomes"
      subtitle={`Sets per ${granularity}`}
      legend={<Legend items={[{ label: "Completed", className: "bg-primary" }, { label: "Attempted", className: "bg-warning" }]} />}
      className="flex-1"
    >
      <ChartContainer config={config} className="aspect-auto h-45 w-full md:h-50">
        <BarChart accessibilityLayer={false} data={data} margin={MARGIN} {...BARS}>
          <CartesianGrid vertical={false} stroke="var(--border-color)" />
          <XAxis {...X_AXIS} />
          <YAxis {...Y_AXIS} width={40} ticks={ticks} domain={[0, ticks[ticks.length - 1]!]} />
          <Bar dataKey="completed" stackId="a" fill="var(--primary)" stroke="var(--surface)" strokeWidth={ring} isAnimationActive={false} />
          <Bar dataKey="attempted" stackId="a" fill="var(--warning)" stroke="var(--surface)" strokeWidth={ring} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}
