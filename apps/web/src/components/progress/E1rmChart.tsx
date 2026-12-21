import { fromKg, type Granularity, type Period } from "@pwr-bldr/shared";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer } from "../ui/chart";
import { formatWeight, periodLabel } from "../../lib/progressFormat";
import type { Units } from "../../lib/progressMetrics";
import { ChartCard, Legend } from "./ChartCard";

const config: ChartConfig = { e1rm: { label: "Estimated 1RM", color: "var(--primary)" } };

/** "Estimated 1RM": the best set per period, the window's best highlighted, gaps for empty periods. */
const NOUN = { day: "day", week: "week", month: "month" } as const;

export function E1rmChart({ periods, granularity, units, exercise }: { periods: Period[]; granularity: Granularity; units: Units; exercise: string }) {
  const data = periods.map((p) => ({
    label: periodLabel(p.start, granularity),
    e1rm: p.e1rm === null ? null : Math.round(fromKg(p.e1rm, units.weight) * 10) / 10,
  }));
  const best = Math.max(...data.map((d) => d.e1rm ?? -Infinity));
  const bestIndex = data.findIndex((d) => d.e1rm === best);
  const bestPeriod = periods[bestIndex];
  return (
    <ChartCard
      slot="chart-e1rm"
      title="Estimated 1RM"
      subtitle={`Best set per ${NOUN[granularity]} · ${exercise}`}
      legend={<Legend className="max-md:hidden" items={[{ label: `Est. 1RM (${units.weight})`, className: "bg-primary", line: true }]} />}
    >
      <div role="img" aria-label={`Estimated 1RM by period. Best ${bestPeriod ? formatWeight(bestPeriod.e1rm, units.weight) : "—"}.`}>
        <ChartContainer config={config} className="aspect-auto h-50 w-full md:h-60">
          <LineChart accessibilityLayer={false} data={data} margin={{ top: 16, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border-color)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} stroke="var(--text-muted)" />
            <YAxis width={48} tickLine={false} axisLine={false} domain={["auto", "auto"]} stroke="var(--text-muted)" />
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
                if (cx === undefined || cy === undefined) return <g key={key} />;
                const isBest = index === bestIndex;
                return <circle key={key} cx={cx} cy={cy} r={isBest ? 6 : 3} fill="var(--primary)" stroke={isBest ? "var(--surface)" : "none"} strokeWidth={2} />;
              }}
            />
          </LineChart>
        </ChartContainer>
      </div>
    </ChartCard>
  );
}
