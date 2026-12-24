import { useState } from "react";
import { useHubTags } from "../../api/hub";
import { MAX_TAGS, TagInput } from "../ui/tag-input";

/** The Hub's tag filter: only tags that public programs have (design "Tag filter"). */
export function HubFilters({ tags, onChange, className }: { tags: string[]; onChange: (tags: string[]) => void; className?: string }) {
  const [text, setText] = useState("");
  const suggestions = useHubTags(text);
  const hint =
    tags.length === 0
      ? "Optional. Add one or more tags to narrow the results."
      : tags.length >= MAX_TAGS
        ? `${MAX_TAGS} of ${MAX_TAGS} tags. Remove one to add another.`
        : "Showing programs that have all of these tags.";
  return (
    <TagInput
      slot="tag-filter"
      className={className}
      label="Filter by tag"
      morePlaceholder="Add another tag"
      hint={hint}
      value={tags}
      onChange={onChange}
      text={text}
      onTextChange={setText}
      suggestions={suggestions}
    />
  );
}
