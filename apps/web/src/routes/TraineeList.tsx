import type { TraineeSummary } from "@pwr-bldr/shared";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { useTrainees } from "../api/coaching";
import { type TraineeFilter, TraineeFilters } from "../components/trainees/TraineeFilters";
import { TraineeTable } from "../components/trainees/TraineeTable";
import { Button } from "../components/ui/button";
import { friendlyMessage } from "../lib/errorMessages";

function apply(trainees: TraineeSummary[], filter: TraineeFilter, term: string) {
  const needle = term.trim().toLowerCase();
  return trainees
    .filter((t) => (filter === "week" ? t.trainedThisWeek : filter === "inactive" ? t.inactive : true))
    .filter((t) => !needle || t.handle.toLowerCase().includes(needle) || t.email.toLowerCase().includes(needle));
}

/** The coach's trainee list (007 US5). Non-coaches go back to their programs. */
export function TraineeList() {
  const query = useTrainees();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<TraineeFilter>("all");
  const [term, setTerm] = useState("");

  if (query.data && !query.data.isCoach) return <Navigate to="/programs" replace />;
  const data = query.data;
  const shown = data ? apply(data.trainees, filter, term) : [];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div data-slot="page-header" className="flex flex-col gap-1">
        <h1 className="text-h1 text-text">Trainees</h1>
        {data && (
          <p className="text-body text-text-muted">
            {data.counts.all} trainees · {data.counts.thisWeek} trained this week
          </p>
        )}
      </div>
      {query.isPending && <p className="text-body text-text-muted">Loading…</p>}
      {query.isError && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(query.error, "load your trainees")}
        </p>
      )}
      {data && data.trainees.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-color p-8 text-center">
          <p className="text-h3 text-text">No trainees yet</p>
          <p className="text-body text-text-muted">Share a program with trainee permissions to start coaching.</p>
          <Button onClick={() => navigate("/programs")}>Go to programs</Button>
        </div>
      )}
      {data && data.trainees.length > 0 && (
        <>
          <TraineeFilters filter={filter} onFilter={setFilter} counts={data.counts} term={term} onTerm={setTerm} />
          {shown.length === 0 ? (
            <p className="p-8 text-center text-body text-text-muted">No trainees match ‘{term.trim()}’.</p>
          ) : (
            <TraineeTable trainees={shown} />
          )}
        </>
      )}
    </div>
  );
}
