import type { HubProgram } from "@pwr-bldr/shared";
import { Link } from "react-router";
import { Icon } from "../Icon";
import { VisibilityTag } from "../program/VisibilityTag";

const number = (n: number) => n.toLocaleString("en-US");
const count = (n: number, one: string, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;

/**
 * A public program (design "Program card", node 9043). The whole card opens the program through the
 * name's link. The author is left out on a profile.
 */
export function ProgramCard({ program, showAuthor = true }: { program: HubProgram; showAuthor?: boolean }) {
  const [first, second, ...more] = program.tags;
  return (
    <article
      data-slot="program-card"
      className="relative flex min-w-0 flex-col gap-2 rounded-lg border border-border-color bg-surface p-4 hover:bg-surface-raised has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-focus"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Icon.Programs className="shrink-0 text-text-muted" />
        <h2 className="min-w-0 text-body-strong text-primary">
          <Link to={`/programs/${program.id}`} className="block truncate outline-none after:absolute after:inset-0" title={program.name}>
            {program.name}
          </Link>
        </h2>
        <VisibilityTag visibility="PUBLIC" />
      </div>
      {program.description && <p className="line-clamp-2 text-body-sm text-text-muted lg:line-clamp-1">{program.description}</p>}
      {first && (
        <ul data-slot="program-tags" aria-label="Tags" className="flex min-w-0 items-center gap-2 pt-1">
          {[first, second].filter(Boolean).map((tag) => (
            <li key={tag} className="truncate rounded-full bg-surface-raised px-2 py-1 text-caption text-text">
              {tag}
            </li>
          ))}
          {more.length > 0 && <li className="shrink-0 text-caption text-text-muted">+{more.length}</li>}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-body-sm text-text-muted">
        {program.average === null ? (
          <span>No ratings yet</span>
        ) : (
          <span className="flex items-center gap-1 text-text">
            <Icon.Star className="fill-current text-warning" />
            <span className="sr-only">Average rating </span>
            {program.average.toFixed(1)}
          </span>
        )}
        <span className="flex items-center gap-1">
          <Icon.Fork />
          {number(program.copies)}
          <span className="sr-only">{program.copies === 1 ? " copy" : " copies"}</span>
        </span>
        <span>
          {count(program.weeks, "week")} · {count(program.daysPerWeek, "day")}/wk
        </span>
        {showAuthor && <span className="min-w-0 truncate">by {program.author.handle}</span>}
      </div>
    </article>
  );
}
