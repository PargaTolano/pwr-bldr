import type { TraineeSummary } from "@pwr-bldr/shared";
import { Link, useNavigate } from "react-router";
import { Icon } from "../Icon";
import { Avatar } from "../ui/avatar";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeader,
  DataTableHeaderRow,
  DataTableRow,
} from "../ui/table";
import { formatDate, formatTime, ProgramAvatar, programNames, StatusPill } from "./parts";

const COLUMN = {
  trainee: "md:flex-1",
  email: "md:shrink md:basis-70",
  program: "md:shrink md:basis-70",
  last: "md:shrink md:basis-50",
  actions: "md:w-24",
};

/**
 * The list (FR-032..FR-035, FR-046). A click anywhere on a row opens the trainee's dashboard; the
 * handle link does the same for the keyboard. From 768 px columns; below it each row stacks its
 * fields 8 px apart and the header is hidden. Long text is cut off, full text in `title`.
 */
export function TraineeTable({ trainees }: { trainees: TraineeSummary[] }) {
  const navigate = useNavigate();
  return (
    <DataTable aria-label="Trainees">
      <DataTableHeader className="max-md:hidden">
        <DataTableHeaderRow>
          <DataTableHead className={COLUMN.trainee}>Trainee</DataTableHead>
          <DataTableHead className={COLUMN.email}>Email</DataTableHead>
          <DataTableHead className={COLUMN.program}>Program</DataTableHead>
          <DataTableHead className={`${COLUMN.last} text-text`} aria-sort="descending">
            Last session ↓
          </DataTableHead>
          <DataTableHead className={COLUMN.actions} aria-label="Actions" />
        </DataTableHeaderRow>
      </DataTableHeader>
      <DataTableBody>
        {trainees.map((t) => (
          <DataTableRow
            key={t.userId}
            className="relative cursor-pointer max-md:h-auto max-md:flex-col max-md:items-start max-md:gap-2 max-md:py-3 max-md:pr-2 max-md:pl-4"
            onClick={(event) => {
              // The link handles its own clicks (new tab, middle click); selecting text is not a click.
              if ((event.target as Element).closest("a") || window.getSelection()?.toString()) return;
              navigate(`/trainees/${t.userId}`);
            }}
          >
            <DataTableCell className={`${COLUMN.trainee} flex items-center gap-2 max-md:px-0`}>
              <Link
                to={`/trainees/${t.userId}`}
                title={`@${t.handle}`}
                className="min-w-0 truncate text-body-strong text-primary underline-offset-4 hover:underline"
              >
                @{t.handle}
              </Link>
              <StatusPill trainee={t} />
            </DataTableCell>
            <DataTableCell className={`${COLUMN.email} flex items-center gap-2 max-md:px-0`}>
              <Avatar src={t.pictureUrl} handle={t.handle} letters={1} className="size-6 bg-border-color text-caption" />
              <span className="block truncate text-body text-text" title={t.email}>
                {t.email}
              </span>
            </DataTableCell>
            <DataTableCell className={`${COLUMN.program} flex items-center gap-2 max-md:px-0`}>
              <ProgramAvatar />
              <span className="block truncate" title={programNames(t)}>
                {programNames(t)}
              </span>
            </DataTableCell>
            <DataTableCell className={`${COLUMN.last} flex flex-col items-start whitespace-nowrap max-md:flex-row max-md:items-center max-md:gap-2 max-md:px-0`}>
              {t.lastSessionAt ? (
                <>
                  <span className="text-body text-text">{formatDate(t.lastSessionAt)}</span>
                  <span className="text-body-sm text-text-muted">{formatTime(t.lastSessionAt)}</span>
                </>
              ) : (
                <span className="text-text-muted">—</span>
              )}
            </DataTableCell>
            <DataTableCell
              aria-hidden="true"
              className={`${COLUMN.actions} flex items-center max-md:absolute max-md:top-1/2 max-md:right-2 max-md:-translate-y-1/2 max-md:px-0`}
            >
              <Icon.ChevronRight className="text-text" />
            </DataTableCell>
          </DataTableRow>
        ))}
      </DataTableBody>
    </DataTable>
  );
}
