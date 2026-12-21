import type { Granularity, Period } from "@pwr-bldr/shared";
import {
  DASH,
  formatPercentChange,
  formatTopSet,
  formatVolume,
  formatWeight,
  num,
  PERIOD_COLUMN,
  periodLabel,
  TABLE_TITLE,
} from "../../lib/progressFormat";
import type { Units } from "../../lib/progressMetrics";
import { cn } from "../../lib/cn";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeader,
  DataTableHeaderRow,
  DataTableRow,
} from "../ui/table";

/** Columns kept below 768 px (FR-045): Period, Volume, vs previous, Est. 1RM. */
const wide = "max-md:hidden";

/** The period-by-period table, newest first (FR-029). Missing values read "—", never 0. */
export function BreakdownTable({ periods, granularity, units }: { periods: Period[]; granularity: Granularity; units: Units }) {
  const rows = [...periods].reverse();
  const cell = "flex-1 basis-0 md:px-4";
  return (
    <section data-slot="breakdown" aria-label={TABLE_TITLE[granularity]} className="flex flex-col gap-3">
      <h2 className="text-h3 text-text">{TABLE_TITLE[granularity]}</h2>
      <DataTable aria-label={TABLE_TITLE[granularity]} className="p-px">
        <DataTableHeader>
          <DataTableHeaderRow>
            <DataTableHead className={cell}>{PERIOD_COLUMN[granularity]}</DataTableHead>
            <DataTableHead className={cn(cell, wide)}>Sessions</DataTableHead>
            <DataTableHead className={cn(cell, wide)}>Sets</DataTableHead>
            <DataTableHead className={cell}>Volume</DataTableHead>
            <DataTableHead className={cell}>vs previous</DataTableHead>
            <DataTableHead className={cn(cell, wide)}>Top set</DataTableHead>
            <DataTableHead className={cell}>Est. 1RM</DataTableHead>
            <DataTableHead className={cn(cell, wide)}>Avg RPE</DataTableHead>
          </DataTableHeaderRow>
        </DataTableHeader>
        <DataTableBody>
          {rows.map((p) => {
            const done = p.completed + p.attempted;
            return (
              <DataTableRow key={p.start} className="h-12">
                <DataTableCell className={cell}>{periodLabel(p.start, granularity)}</DataTableCell>
                <DataTableCell className={cn(cell, wide)}>{p.sessions || DASH}</DataTableCell>
                <DataTableCell className={cn(cell, wide)}>{done ? `${p.completed}/${done}` : DASH}</DataTableCell>
                <DataTableCell className={cell}>{formatVolume(p.volumeKg, units.weight)}</DataTableCell>
                <DataTableCell className={cell}>{formatPercentChange(p.volumeChange)}</DataTableCell>
                <DataTableCell className={cn(cell, wide)}>{formatTopSet(p.topSet, units.weight)}</DataTableCell>
                <DataTableCell className={cell}>{formatWeight(p.e1rm, units.weight)}</DataTableCell>
                <DataTableCell className={cn(cell, wide)}>{p.rpe === null ? DASH : num(p.rpe)}</DataTableCell>
              </DataTableRow>
            );
          })}
        </DataTableBody>
      </DataTable>
    </section>
  );
}
