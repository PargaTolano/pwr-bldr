import type { ProgramStats as Stats } from "@pwr-bldr/shared";
import { Icon } from "../Icon";

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** The average, number of ratings and copies of a program (design "Program stats", node 16189). */
export function ProgramStats({ stats }: { stats: Stats }) {
  return (
    <div data-slot="program-stats" className="flex w-fit max-w-full flex-wrap items-center gap-x-4 gap-y-1">
      <span className="flex items-center gap-1">
        {stats.average === null ? (
          <>
            <Icon.Star className="shrink-0 text-text-muted" />
            <span className="text-body-sm text-text-muted">No ratings yet</span>
          </>
        ) : (
          <>
            <Icon.Star className="shrink-0 fill-current text-warning" />
            <span className="text-label text-text">{stats.average.toFixed(1)}</span>
            <span className="sr-only"> average from </span>
            <span className="text-body-sm text-text-muted">{count(stats.ratings, "rating")}</span>
          </>
        )}
      </span>
      <span className="flex items-center gap-1 text-text-muted">
        <Icon.Fork className="shrink-0" />
        <span className="text-body-sm">{count(stats.copies, "copy", "copies")}</span>
      </span>
    </div>
  );
}
