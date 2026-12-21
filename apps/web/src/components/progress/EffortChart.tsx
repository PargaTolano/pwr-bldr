import type { Granularity, Period } from "@pwr-bldr/shared";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer } from "../ui/chart";
import { periodLabel } from "../../lib/progressFormat";
import { ChartCard, Legend } from "./ChartCard";

const config: ChartConfig = {
  rpe: { label: "Performed", color: "var(--primary)" },
  prescribed: { label: "Prescribed", color: "var(--text-muted)" },
};

/** "Effort · RPE": performed against prescribed RPE per period (FR-025). */
export function EffortChart({ periods, granularity }: { periods: Period[]; granularity: Granularity }) {
  const data = periods.map((p) => ({
    label: periodLabel(p.start, granularity),
    rpe: p.rpe === null ? null : Math.round(p.rpe * 10) / 10,
    prescribed: p.prescribedRpe === null ? null : Math.round(p.prescribedRpe * 10) / 10,
  }));
  return (
    <ChartCard
      slot="chart-effort"
      title="Effort · RPE"
      subtitle="Weekly average"
      legend={<Legend items={[{ label: "Performed", className: "bg-primary" }, { label: "Prescribed", className: "bg-text-muted" }]} />}
      className="flex-1"
    >
      <ChartContainer config={config} className="aspect-auto h-45 w-full md:h-50">
        <LineChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border-color)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} stroke="var(--text-muted)" />
          <YAxis width={32} tickLine={false} axisLine={false} domain={[5, 10]} stroke="var(--text-muted)" />
          <Line dataKey="prescribed" type="monotone" stroke="var(--text-muted)" strokeDasharray="4 4" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
          <Line dataKey="rpe" type="monotone" stroke="var(--primary)" strokeWidth={2} dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
}
