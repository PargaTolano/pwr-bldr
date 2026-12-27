import type { HubProgram, ProgramCardData } from "@pwr-bldr/shared";
import { Link } from "react-router";
import { Icon } from "../Icon";
import { profilePath } from "../../lib/profilePath";
import { VisibilityTag } from "../program/VisibilityTag";

/** One column of cards, two from 1024 px. */
export const CARD_GRID = "grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-2";
/** The height of a card, for the block that stands in for it. */
export const CARD_SKELETON = "h-40 lg:h-36";

const number = (n: number) => n.toLocaleString("en-US");
const count = (n: number, one: string, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;

/**
 * A public program (design "Program card", node 9043). The whole card opens the program through the
 * name's link. On a profile there is no author, and the name is one heading level lower, under the
 * section's title.
 */
export function ProgramCard({ program }: { program: HubProgram | ProgramCardData }) {
  const author = "author" in program ? program.author : null;
  const Heading = author ? "h2" : "h3";
  const [first, second, ...more] = program.tags;
  return (
    <article
      data-slot="program-card"
      className="relative flex min-w-0 flex-col gap-2 rounded-lg border border-border-color bg-surface p-4 hover:bg-surface-raised has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-focus"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Icon.Programs className="shrink-0 text-text-muted" />
        <Heading className="min-w-0 text-body-strong text-primary">
          <Link to={`/programs/${program.id}`} className="block truncate outline-none after:absolute after:inset-0" title={program.name}>
            {program.name}
          </Link>
        </Heading>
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
        {author && (
          <span className="flex min-w-0 gap-1">
            by{" "}
            {author.deleted ? (
              <span className="truncate">{author.handle}</span>
            ) : (
              // Above the name's link, which covers the card.
              <Link
                to={profilePath(author.handle)}
                className="relative z-10 min-w-0 rounded-sm underline-offset-4 outline-none hover:text-text hover:underline focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-1 [@media(pointer:coarse)]:after:-inset-y-3.5 [@media(pointer:coarse)]:after:content-['']"
              >
                <span className="block truncate">{author.handle}</span>
              </Link>
            )}
          </span>
        )}
      </div>
    </article>
  );
}
