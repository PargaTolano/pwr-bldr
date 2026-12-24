import { useState } from "react";
import { useHubTags } from "../../api/hub";
import { MAX_TAGS, TagInput } from "../ui/tag-input";

/** The program's tags while editing (FR-018 to FR-021). */
export function ProgramTagField({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState("");
  const suggestions = useHubTags(text);
  const hint =
    value.length >= MAX_TAGS
      ? `${MAX_TAGS} of ${MAX_TAGS} tags. Remove one to add another.`
      : `${value.length === 0 ? `Up to ${MAX_TAGS}` : `${value.length} of ${MAX_TAGS}`} tags. Press Enter or comma to add one.`;
  return (
    <TagInput
      slot="tag-input"
      className="w-full md:w-120"
      label="Add a tag"
      hint={hint}
      allowCreate
      value={value}
      onChange={onChange}
      text={text}
      onTextChange={setText}
      suggestions={suggestions}
    />
  );
}
