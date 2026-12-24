/** A program's tags, for everyone who is not choosing them (design "Program tag", node 16845). */
export function ProgramTags({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <ul data-slot="program-tags" aria-label="Tags" className="flex w-fit max-w-full flex-wrap gap-2">
      {tags.map((tag) => (
        <li key={tag} className="flex h-6 max-w-full items-center rounded-full bg-surface-raised px-2 text-caption text-text">
          <span className="truncate">{tag}</span>
        </li>
      ))}
    </ul>
  );
}
