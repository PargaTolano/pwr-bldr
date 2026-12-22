import type { Summary } from "@pwr-bldr/shared";
import {
  changeTone,
  DASH,
  fixed1,
  formatPercent,
  formatPercentChange,
  formatPoints,
  formatRpe,
  formatVolume,
  formatWeight,
  formatWeightChange,
  rpeDiff,
  signed,
} from "../../lib/progressFormat";
import type { Units } from "../../lib/progressMetrics";
import { cn } from "../../lib/cn";

/**
 * One tile: Caption label, Heading 1 value, then the change in its colour with a muted note. Below
 * 768 px the note is left out, or replaced by `shortNote`, as drawn.
 */
function Tile({ label, value, change, tone, note, shortNote }: { label: string; value: string; change: string; tone: string; note?: string; shortNote?: string }) {
  return (
    <div data-slot="stat-tile" className="flex min-w-0 flex-col gap-2 rounded-lg border border-border-color bg-surface p-4">
      <span className="text-caption text-text-muted">{label}</span>
      <span className="text-h1 text-text tabular-nums">{value}</span>
      <span className="flex flex-wrap items-center gap-x-2">
        <span className={cn("text-label", tone)}>{change}</span>
        {note && change !== DASH && <span className="text-body-sm text-text-muted max-md:hidden">{note}</span>}
        {shortNote && change !== DASH && <span className="text-body-sm text-text-muted md:hidden">{shortNote}</span>}
      </span>
    </div>
  );
}

/** "vs prior 12 weeks" for a quick range, "vs prior period" for a custom one. All has no change. */
export function priorLabel(range: string | null): string {
  const names: Record<string, string> = { "4W": "4 weeks", "12W": "12 weeks", "6M": "6 months", "1Y": "year" };
  return `vs prior ${(range && names[range]) || "period"}`;
}

/** The four stat tiles (FR-015..FR-018): 2 × 2 while narrow, one row from 1024 px. */
export function StatTiles({ summary, units, range }: { summary: Summary; units: Units; range: string | null }) {
  const effort = rpeDiff(summary.rpe, summary.prescribedRpe);
  return (
    <div data-slot="stat-tiles" className="grid grid-cols-2 gap-2 md:gap-4 lg:grid-cols-4">
      <Tile
        label="EST. 1RM"
        value={formatWeight(summary.e1rm, units.weight)}
        change={formatWeightChange(summary.e1rmChange, units.weight)}
        tone={changeTone(summary.e1rmChange)}
        note="in window"
      />
      <Tile
        label="VOLUME LOAD"
        value={formatVolume(summary.volumeKg, units.weight)}
        change={formatPercentChange(summary.volumeChange)}
        tone={changeTone(summary.volumeChange)}
        note={priorLabel(range)}
      />
      <Tile
        label="SETS COMPLETED"
        value={formatPercent(summary.completionRate)}
        change={formatPoints(summary.completionChange)}
        tone={changeTone(summary.completionChange)}
        note={priorLabel(range)}
      />
      {/* Working harder than planned is the drawn warning, so this tile's colours are the reverse. */}
      <Tile
        label="AVG RPE"
        value={formatRpe(summary.rpe)}
        change={effort === null ? DASH : signed(effort, fixed1(Math.abs(effort)))}
        tone={changeTone(effort === null ? null : -effort)}
        note={`vs plan ${formatRpe(summary.prescribedRpe)}`}
        shortNote="vs plan"
      />
    </div>
  );
}
