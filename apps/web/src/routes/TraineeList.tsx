import type { TraineeSummary } from "@pwr-bldr/shared";
import { useState } from "react";
import { Navigate } from "react-router";
import { useTrainees } from "../api/coaching";
import { CoachingRequests } from "../components/trainees/CoachingRequests";
import { type TraineeFilter, TraineeFilters } from "../components/trainees/TraineeFilters";
import { TraineeTable } from "../components/trainees/TraineeTable";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { friendlyMessage } from "../lib/errorMessages";

function apply(trainees: TraineeSummary[], filter: TraineeFilter, term: string) {
  const needle = term.trim().toLowerCase();
  return trainees
    .filter((t) => (filter === "week" ? t.trainedThisWeek : filter === "inactive" ? t.inactive : true))
    .filter((t) => !needle || `@${t.handle}`.toLowerCase().includes(needle) || t.email.toLowerCase().includes(needle));
}

/** Why the list is empty: the search when there is one, else the filter. */
function emptyMessage(filter: TraineeFilter, term: string) {
  if (term.trim()) return `No trainees match ‘${term.trim()}’.`;
  return filter === "week" ? "No trainees have trained this week." : "No trainees are inactive.";
}

/**
 * The coach's trainee list (007 US5) under the coaching requests (009 US9). Who has neither goes
 * back to their programs.
 */
export function TraineeList() {
  const query = useTrainees();
  const [filter, setFilter] = useState<TraineeFilter>("all");
  const [term, setTerm] = useState("");

  if (query.data && !query.data.isCoach && query.data.requests.length === 0) return <Navigate to="/programs" replace />;
  const data = query.data;
  const shown = data ? apply(data.trainees, filter, term) : [];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div data-slot="page-header" className="flex flex-col gap-1">
        <h1 className="text-h1 text-text">Trainees</h1>
        {data?.isCoach && (
          <p className="text-body text-text-muted">
            {data.counts.all} trainees · {data.counts.thisWeek} trained this week
          </p>
        )}
        {query.isPending && <Skeleton className="h-5 w-50.75" />}
      </div>
      {query.isPending && (
        <SkeletonRegion className="flex flex-col gap-4 md:gap-6">
          <div data-slot="toolbar" className="flex flex-col gap-3 md:h-10 md:flex-row md:items-center">
            <Skeleton className="h-9.5 md:w-62.5" />
            <span className="hidden flex-1 md:block" />
            <Skeleton className="h-10 md:w-70" />
          </div>
          <Skeleton className="h-64" />
        </SkeletonRegion>
      )}
      {query.isError && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(query.error, "load your trainees")}
        </p>
      )}
      {data && data.requests.length > 0 && <CoachingRequests requests={data.requests} />}
      {data?.isCoach && (
        <>
          <TraineeFilters filter={filter} onFilter={setFilter} counts={data.counts} term={term} onTerm={setTerm} />
          {shown.length === 0 ? (
            <p className="p-8 text-center text-body text-text-muted">{emptyMessage(filter, term)}</p>
          ) : (
            <TraineeTable trainees={shown} />
          )}
        </>
      )}
    </div>
  );
}
