import { SearchField } from "../ui/search-field";
import { Segmented } from "../ui/segmented";

export type TraineeFilter = "all" | "week" | "inactive";

/** All / This week / Inactive with counts, and the "Search trainees" field (FR-032, FR-033). */
export function TraineeFilters({
  filter,
  onFilter,
  counts,
  term,
  onTerm,
}: {
  filter: TraineeFilter;
  onFilter: (filter: TraineeFilter) => void;
  counts: { all: number; thisWeek: number; inactive: number };
  term: string;
  onTerm: (term: string) => void;
}) {
  return (
    <div data-slot="toolbar" className="flex flex-col gap-3 md:flex-row md:items-center">
      <Segmented
        label="Filter trainees"
        className="max-md:w-full max-md:[&>button]:min-w-0 max-md:[&>button]:flex-1 max-md:[&>button]:px-0"
        value={filter}
        onValueChange={(value) => onFilter(value as TraineeFilter)}
        items={[
          { value: "all", label: "All", count: counts.all },
          { value: "week", label: "This week", count: counts.thisWeek },
          { value: "inactive", label: "Inactive", count: counts.inactive },
        ]}
      />
      <span className="hidden flex-1 md:block" />
      <SearchField
        aria-label="Search trainees"
        placeholder="Search trainees"
        className="md:w-70"
        value={term}
        onChange={(e) => onTerm(e.target.value)}
      />
    </div>
  );
}
