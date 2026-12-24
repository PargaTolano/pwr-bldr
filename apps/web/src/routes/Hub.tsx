import { hubSort, type HubProgram, type HubSort } from "@pwr-bldr/shared";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useHubPrograms } from "../api/hub";
import { ProgramCard } from "../components/hub/ProgramCard";
import { SortControl } from "../components/hub/SortControl";
import { Icon } from "../components/Icon";
import { Button } from "../components/ui/button";
import { SearchField } from "../components/ui/search-field";
import { friendlyMessage } from "../lib/errorMessages";

const PAUSE = 300;

/** All public programs (design "Hub"). Search and order live in the address (009 research R10). */
export function Hub() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const sort = hubSort.catch("popularity").parse(params.get("sort") ?? undefined);

  const update = (name: "q" | "sort", value: string, replace = false) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace },
    );

  // The field leads while typing; the address follows after a pause. A change of the address from
  // elsewhere (the Hub link, "Clear filters") puts its text back into the field.
  const [text, setText] = useState(q);
  const written = useRef(q);
  useEffect(() => {
    if (q === written.current) return;
    written.current = q;
    setText(q);
  }, [q]);
  useEffect(() => {
    if (text === written.current) return;
    const timer = setTimeout(() => {
      written.current = text;
      update("q", text, true);
    }, PAUSE);
    return () => clearTimeout(timer);
  });

  const results = useHubPrograms(q.trim(), sort);
  const last = results.data?.pages.at(-1);
  // Results can shift between two groups; a program already shown is not repeated (FR-048).
  const programs = new Map<string, HubProgram>();
  for (const page of results.data?.pages ?? []) for (const program of page.programs) programs.set(program.id, program);

  const summary = () => {
    if (!last) return null;
    const total = last.total.toLocaleString("en-US");
    if (q.trim()) return `${last.matching.toLocaleString("en-US")} of ${total} public programs`;
    return `${total} public program${last.total === 1 ? "" : "s"}`;
  };

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div data-slot="page-header" className="flex flex-col gap-1">
        <h1 className="text-h1 text-text">Hub</h1>
        {last && (
          <p className="text-body text-text-muted" aria-live="polite">
            {summary()}
          </p>
        )}
      </div>

      <div data-slot="toolbar" className="flex flex-col gap-3 md:flex-row md:items-center">
        <SearchField
          aria-label="Search public programs"
          placeholder="Search public programs"
          maxLength={100}
          className="md:flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <SortControl value={sort} onValueChange={(next: HubSort) => update("sort", next === "popularity" ? "" : next)} />
      </div>

      {results.isPending && <p className="text-body text-text-muted">Loading…</p>}
      {results.isError && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(results.error, "load the Hub")}
        </p>
      )}

      {last && programs.size === 0 && (
        <div
          data-slot="empty-state"
          className="flex flex-col items-center gap-3 rounded-lg border border-border-color bg-surface px-6 py-12 text-center"
        >
          <p className="text-body-strong text-text">No programs match</p>
          <p className="text-body text-text-muted">Remove a tag or try another search.</p>
          <Button variant="secondary" onClick={() => update("q", "")}>
            <Icon.Plus />
            Clear filters
          </Button>
        </div>
      )}

      {programs.size > 0 && (
        <div data-slot="program-grid" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[...programs.values()].map((program) => (
            <ProgramCard key={program.id} program={program} />
          ))}
        </div>
      )}

      {results.hasNextPage && (
        <div data-slot="load-more" className="flex justify-center">
          <Button variant="secondary" disabled={results.isFetchingNextPage} onClick={() => void results.fetchNextPage()}>
            <Icon.Plus />
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
