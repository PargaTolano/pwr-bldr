import type { Granularity, Period } from "@pwr-bldr/shared";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer } from "../ui/chart";
import { periodLabel } from "../../lib/progressFormat";
import { ChartCard, Legend } from "./ChartCard";

const config: ChartConfig = {
  completed: { label: "Completed", color: "var(--primary)" },
  attempted: { label: "Attempted", color: "var(--warning)" },
};

/** "Set outcomes": Completed and Attempted per period (FR-025). Empty periods stay empty. */
export function OutcomesChart({ periods, granularity }: { periods: Period[]; granularity: Granularity }) {
  const data = periods.map((p) => ({
    label: periodLabel(p.start, granularity),
    completed: p.completed || null,
    attempted: p.attempted || null,
  }));
  return (
    <ChartCard
      slot="chart-outcomes"
      title="Set outcomes"
      subtitle={`Sets per ${granularity}`}
      legend={<Legend items={[{ label: "Completed", className: "bg-primary" }, { label: "Attempted", className: "bg-warning" }]} />}
      className="flex-1"
    >
      <ChartContainer config={config} className="aspect-auto h-45 w-full md:h-50">
        <BarChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border-color)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} stroke="var(--text-muted)" />
          <YAxis width={32} tickLine={false} axisLine={false} allowDecimals={false} stroke="var(--text-muted)" />
          <Bar dataKey="completed" stackId="a" fill="var(--primary)" isAnimationActive={false} />
          <Bar dataKey="attempted" stackId="a" fill="var(--warning)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}
