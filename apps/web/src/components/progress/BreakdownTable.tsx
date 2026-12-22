import type { Granularity, Period } from "@pwr-bldr/shared";
import {
  changeTone,
  DASH,
  formatPercentChange,
  formatRpe,
  formatTopSet,
  formatVolume,
  formatWeight,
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

interface Column {
  head: string;
  /** Column width as drawn: mobile, then desktop. The first column takes the rest. */
  width: string;
  value: (period: Period) => string;
  tone?: (period: Period) => string;
}

/** Hidden below 768 px, where only Period, Volume, vs previous and Est. 1RM are kept (FR-045). */
const wide = "max-md:hidden";

const columns = (units: Units): Column[] => [
  { head: "Sessions", width: cn(wide, "md:basis-25"), value: (p) => String(p.sessions || DASH) },
  {
    head: "Sets",
    width: cn(wide, "md:basis-25"),
    value: (p) => (p.completed + p.attempted ? `${p.completed}/${p.completed + p.attempted}` : DASH),
  },
  { head: "Volume", width: "basis-21 md:basis-32.5", value: (p) => formatVolume(p.volumeKg, units.weight) },
  {
    head: "vs previous",
    width: "basis-23 md:basis-32.5",
    value: (p) => formatPercentChange(p.volumeChange),
    tone: (p) => changeTone(p.volumeChange),
  },
  { head: "Top set", width: cn(wide, "md:basis-37.5"), value: (p) => formatTopSet(p.topSet, units.weight) },
  { head: "Est. 1RM", width: "basis-24 md:basis-32.5", value: (p) => formatWeight(p.e1rm, units.weight) },
  { head: "Avg RPE", width: cn(wide, "md:basis-25"), value: (p) => formatRpe(p.rpe) },
];

/**
 * The period-by-period table, newest first (FR-029). Numbers are right-aligned in the Code style.
 * Missing values read "—", never 0. Between 768 px and the width all eight columns need, the table
 * scrolls inside its own box.
 */
export function BreakdownTable({ periods, granularity, units }: { periods: Period[]; granularity: Granularity; units: Units }) {
  const rows = [...periods].reverse();
  const first = "min-w-16 flex-1 basis-0 px-2";
  const number = "shrink px-2 text-right whitespace-nowrap";
  const cells = columns(units);
  return (
    <section data-slot="breakdown" aria-label={TABLE_TITLE[granularity]} className="flex flex-col gap-3">
      <h2 className="text-h3 text-text">{TABLE_TITLE[granularity]}</h2>
      <DataTable aria-label={TABLE_TITLE[granularity]} className="p-px md:overflow-x-auto">
        <DataTableHeader className="md:min-w-188">
          <DataTableHeaderRow className="h-8">
            <DataTableHead className={first}>{PERIOD_COLUMN[granularity]}</DataTableHead>
            {cells.map((c) => (
              <DataTableHead key={c.head} className={cn(number, c.width)}>
                {c.head}
              </DataTableHead>
            ))}
          </DataTableHeaderRow>
        </DataTableHeader>
        <DataTableBody className="md:min-w-188">
          {rows.map((p) => (
            <DataTableRow key={p.start} className="h-12">
              <DataTableCell className={cn(first, "whitespace-nowrap")}>{periodLabel(p.start, granularity)}</DataTableCell>
              {cells.map((c) => (
                <DataTableCell key={c.head} className={cn(number, "text-code", c.width, c.tone?.(p))}>
                  {c.value(p)}
                </DataTableCell>
              ))}
            </DataTableRow>
          ))}
        </DataTableBody>
      </DataTable>
    </section>
  );
}
