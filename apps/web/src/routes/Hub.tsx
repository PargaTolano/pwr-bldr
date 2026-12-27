import { HUB_PAGE, hubSort, tagKey, type HubProgram, type HubSort } from "@pwr-bldr/shared";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useHubPrograms } from "../api/hub";
import { HubFilters } from "../components/hub/HubFilters";
import { CARD_GRID, CARD_SKELETON, ProgramCard } from "../components/hub/ProgramCard";
import { SortControl } from "../components/hub/SortControl";
import { Button } from "../components/ui/button";
import { SearchField } from "../components/ui/search-field";
import { RemovableTag } from "../components/ui/removable-tag";
import { MAX_TAGS } from "../components/ui/tag-input";
import { friendlyMessage } from "../lib/errorMessages";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";

const PAUSE = 300;

/** The address's tags as the API accepts them: each once, at most five. */
function addressTags(params: URLSearchParams): string[] {
  const tags = new Map<string, string>();
  for (const tag of params.getAll("tag")) {
    const name = tag.trim();
    if (name && name.length <= 24 && !name.includes(",") && !tags.has(tagKey(name))) tags.set(tagKey(name), name);
  }
  return [...tags.values()].slice(0, MAX_TAGS);
}

/** All public programs (design "Hub"). Search, tags and order live in the address (009 research R10). */
export function Hub() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const sort = hubSort.catch("popularity").parse(params.get("sort") ?? undefined);

  const tags = addressTags(params);
  const by = params.get("by") ?? "";

  const change = (edit: (next: URLSearchParams) => void, replace = false) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        edit(next);
        return next;
      },
      { replace },
    );
  const update = (name: "q" | "sort", value: string, replace = false) =>
    change((next) => (value ? next.set(name, value) : next.delete(name)), replace);
  const setTags = (names: string[]) =>
    change((next) => {
      next.delete("tag");
      for (const name of names) next.append("tag", name);
    });
  const clearFilters = () =>
    change((next) => {
      next.delete("q");
      next.delete("tag");
      next.delete("by");
    });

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

  const results = useHubPrograms(q.trim(), tags, sort, by);
  const last = results.data?.pages.at(-1);
  // Results can shift between two groups; a program already shown is not repeated (FR-048).
  const programs = new Map<string, HubProgram>();
  for (const page of results.data?.pages ?? []) for (const program of page.programs) programs.set(program.id, program);

  const summary = () => {
    if (!last) return null;
    const total = last.total.toLocaleString("en-US");
    if (q.trim() || tags.length > 0 || by) return `${last.matching.toLocaleString("en-US")} of ${total} public programs`;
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

      {/* Below 768 px: search, tags, order. From there the order sits beside the search. */}
      <div data-slot="toolbar" className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-y-6">
        <SearchField
          aria-label="Search public programs"
          placeholder="Search public programs"
          maxLength={100}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <HubFilters tags={tags} onChange={setTags} className="md:order-last md:col-span-2" />
        <SortControl className="justify-self-start" value={sort} onValueChange={(next: HubSort) => update("sort", next === "popularity" ? "" : next)} />
      </div>

      {by && (
        <div data-slot="author-filter" className="flex min-w-0">
          <RemovableTag removeLabel={`Remove filter: programs by @${by}`} onRemove={() => change((next) => next.delete("by"))}>
            Programs by @{by}
          </RemovableTag>
        </div>
      )}

      {results.isPending && (
        <SkeletonRegion className={CARD_GRID}>
          {Array.from({ length: HUB_PAGE }, (_, i) => (
            <Skeleton key={i} className={CARD_SKELETON} />
          ))}
        </SkeletonRegion>
      )}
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
          <p className="text-body text-text-muted">{by ? "Remove a filter or try another search." : "Remove a tag or try another search."}</p>
          <Button variant="secondary" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      )}

      {programs.size > 0 && (
        <div data-slot="program-grid" className={CARD_GRID}>
          {[...programs.values()].map((program) => (
            <ProgramCard key={program.id} program={program} />
          ))}
        </div>
      )}

      {results.hasNextPage && (
        <div data-slot="load-more" className="flex justify-center">
          <Button variant="secondary" disabled={results.isFetchingNextPage} onClick={() => void results.fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
