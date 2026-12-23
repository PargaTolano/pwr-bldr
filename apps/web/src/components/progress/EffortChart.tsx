import type { Granularity, Period } from "@pwr-bldr/shared";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer } from "../ui/chart";
import { rpeTicks } from "../../lib/chartTicks";
import { axisLabels } from "../../lib/progressFormat";
import { ChartCard, Legend } from "./ChartCard";
import { DOT, LINE_MARGIN, LINE_WIDTH, X_AXIS, Y_AXIS } from "./chartParts";

const config: ChartConfig = {
  rpe: { label: "Performed", color: "var(--primary)" },
  prescribed: { label: "Prescribed", color: "var(--text-muted)" },
};

const AVERAGE: Record<Granularity, string> = { day: "Daily average", week: "Weekly average", month: "Monthly average" };

/** "Effort · RPE": performed against prescribed RPE per period (FR-028). */
export function EffortChart({ periods, granularity }: { periods: Period[]; granularity: Granularity }) {
  const labels = axisLabels(periods.map((p) => p.start), granularity);
  const data = periods.map((p, i) => ({
    label: labels[i],
    rpe: p.rpe === null ? null : Math.round(p.rpe * 10) / 10,
    prescribed: p.prescribedRpe === null ? null : Math.round(p.prescribedRpe * 10) / 10,
  }));
  const ticks = rpeTicks(Math.min(5, ...data.flatMap((d) => [d.rpe ?? 5, d.prescribed ?? 5])));
  return (
    <ChartCard
      slot="chart-effort"
      title="Effort · RPE"
      subtitle={AVERAGE[granularity]}
      legend={<Legend items={[{ label: "Performed", className: "bg-primary" }, { label: "Prescribed", className: "bg-text-muted", dashed: true }]} />}
      className="flex-1"
    >
      <ChartContainer config={config} className={`aspect-auto h-45 md:h-50 ${LINE_WIDTH}`}>
        <LineChart accessibilityLayer={false} data={data} margin={LINE_MARGIN}>
          <CartesianGrid vertical={false} stroke="var(--border-color)" />
          <XAxis {...X_AXIS} />
          <YAxis {...Y_AXIS} width={40} ticks={ticks} domain={[ticks[0]!, 10]} />
          <Line dataKey="prescribed" type="linear" stroke="var(--text-muted)" strokeDasharray="4 4" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
          <Line dataKey="rpe" type="linear" stroke="var(--primary)" strokeWidth={2} dot={DOT} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
}
