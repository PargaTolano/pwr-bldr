import type { Summary } from "@pwr-bldr/shared";
import {
  DASH,
  formatPercent,
  formatPercentChange,
  formatPoints,
  formatRpeDiff,
  formatVolume,
  formatWeight,
  formatWeightChange,
  num,
} from "../../lib/progressFormat";
import type { Units } from "../../lib/progressMetrics";

function Tile({ label, value, change }: { label: string; value: string; change: string }) {
  return (
    <div data-slot="stat-tile" className="flex min-w-0 flex-col gap-2 rounded-lg border border-border-color bg-surface p-4">
      <span className="text-caption text-text-muted">{label}</span>
      <span className="text-h1 text-text tabular-nums">{value}</span>
      <span className="text-body-sm text-text-muted">{change}</span>
    </div>
  );
}

/** "vs prior 12 weeks" for a quick range, "vs prior period" for a custom one, nothing for All. */
export function priorLabel(range: string | null): string {
  if (range === "All") return "";
  const names: Record<string, string> = { "4W": "4 weeks", "12W": "12 weeks", "6M": "6 months", "1Y": "year" };
  return range && names[range] ? ` vs prior ${names[range]}` : " vs prior period";
}

/** The four stat tiles (FR-017..FR-021): 2 × 2 on mobile, one row from 768 px. */
export function StatTiles({ summary, units, range }: { summary: Summary; units: Units; range: string | null }) {
  const volumeChange = formatPercentChange(summary.volumeChange);
  return (
    <div data-slot="stat-tiles" className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-4">
      <Tile
        label="EST. 1RM"
        value={formatWeight(summary.e1rm, units.weight)}
        change={summary.e1rmChange === null ? DASH : `${formatWeightChange(summary.e1rmChange, units.weight)} in window`}
      />
      <Tile
        label="VOLUME LOAD"
        value={formatVolume(summary.volumeKg, units.weight)}
        change={volumeChange === DASH ? DASH : `${volumeChange}${priorLabel(range)}`}
      />
      <Tile label="SETS COMPLETED" value={formatPercent(summary.completionRate)} change={formatPoints(summary.completionChange)} />
      <Tile
        label="AVG RPE"
        value={summary.rpe === null ? DASH : num(summary.rpe)}
        change={formatRpeDiff(summary.rpe, summary.prescribedRpe)}
      />
    </div>
  );
}
