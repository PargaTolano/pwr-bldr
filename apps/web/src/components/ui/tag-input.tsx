import { tagKey } from "@pwr-bldr/shared";
import { Popover } from "radix-ui";
import { useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "../Icon";

export const MAX_TAGS = 5;

interface Props {
  /** The chosen tags, in order. */
  value: string[];
  onChange: (tags: string[]) => void;
  /** Suggestions for the text, from public programs. */
  suggestions: string[];
  text: string;
  onTextChange: (text: string) => void;
  /** Whether a tag that no public program has can be added. */
  allowCreate?: boolean;
  label: string;
  hint: string;
  /** The placeholder after the first tag; the label, if not given. */
  morePlaceholder?: string;
  slot: string;
  className?: string;
}

/**
 * Tags as removable chips before a text field with suggestions (design "Tag input" and "Tag menu",
 * nodes 17126, 17165 and 16845). Enter or a comma adds, Backspace in an empty field removes the last
 * tag, the arrows move through the suggestions and Escape closes them. While editing, nothing is
 * highlighted until the arrows move, so that Enter adds what was typed; without `allowCreate` only
 * suggestions can be added, and the first one is ready for Enter.
 */
export function TagInput({ value, onChange, suggestions, text, onTextChange, allowCreate, label, hint, morePlaceholder = label, slot, className }: Props) {
  const [open, setOpen] = useState(false);
  const [moved, setMoved] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const hintId = useId();

  const full = value.length >= MAX_TAGS;
  const chosen = new Set(value.map(tagKey));
  const key = tagKey(text);
  // Suggestions of an earlier text can still be shown while the next ones load.
  const offered = suggestions.filter((tag) => !chosen.has(tagKey(tag)) && tagKey(tag).includes(key));
  const create = !!allowCreate && key !== "" && !chosen.has(key) && !suggestions.some((tag) => tagKey(tag) === key);
  const options = [
    ...offered.map((tag) => ({ tag, label: tag, icon: Icon.Tag })),
    ...(create ? [{ tag: text.trim(), label: `Create “${text.trim()}”`, icon: Icon.Plus }] : []),
  ];
  const shown = open && !full && options.length > 0;
  const active = !shown ? -1 : Math.min(moved ?? (allowCreate ? -1 : 0), options.length - 1);

  /** Adds what each name stands for: the Hub's spelling, or, if allowed, the name itself. */
  const add = (...names: string[]) => {
    const next = [...value];
    for (const name of names) {
      const wanted = tagKey(name);
      const tag = suggestions.find((s) => tagKey(s) === wanted) ?? (allowCreate ? name.trim() : undefined);
      if (tag && next.length < MAX_TAGS && !next.some((t) => tagKey(t) === wanted)) next.push(tag);
    }
    if (next.length > value.length) onChange(next);
  };

  const pick = (name: string) => {
    add(name);
    onTextChange("");
    setOpen(false);
    setMoved(null);
    input.current?.focus();
  };

  const type = (typed: string) => {
    let next = typed;
    if (typed.includes(",")) {
      const parts = typed.split(",");
      const rest = parts.pop()!;
      const names = parts.filter((part) => part.trim());
      add(...names);
      // Text that cannot be added stays in the field.
      const known = new Set(suggestions.map(tagKey));
      next = rest || (allowCreate ? "" : names.filter((name) => !known.has(tagKey(name))).join(" "));
    }
    setMoved(null);
    setOpen(next !== "");
    onTextChange(next);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!shown) return setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const from = active < 0 && step < 0 ? 0 : active;
      setMoved((from + step + options.length) % options.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (active >= 0) pick(options[active]!.tag);
      else if (allowCreate && key) pick(text);
    } else if (event.key === "Escape" && shown) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === "Backspace" && text === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div ref={root} data-slot={slot} className={cn("flex min-w-0 flex-col gap-1", className)}>
      <Popover.Root open={shown} onOpenChange={setOpen}>
        <div
          className="flex min-h-10 cursor-text flex-wrap content-center items-center gap-2 rounded-md border border-border-color bg-surface-sunken px-3 py-[7px] has-[input:focus]:border-2 has-[input:focus]:border-primary has-[input:focus]:px-[11px] has-[input:focus]:py-[6px]"
          onClick={() => input.current?.focus()}
        >
          <Icon.Tag className="shrink-0 text-text" />
          {value.map((tag) => (
            <span key={tag} className="flex h-6 min-w-0 items-center gap-1 rounded-full bg-surface-raised px-2 text-caption text-text">
              <span className="truncate">{tag}</span>
              <button
                type="button"
                aria-label={`Remove tag ${tag}`}
                className="relative flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-3.5"
                onClick={() => {
                  onChange(value.filter((t) => t !== tag));
                  input.current?.focus();
                }}
              >
                <Icon.X />
              </button>
            </span>
          ))}
          <Popover.Anchor asChild>
            <input
              ref={input}
              role="combobox"
              aria-label={label}
              aria-describedby={hintId}
              aria-expanded={shown}
              aria-controls={shown ? listId : undefined}
              aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
              aria-autocomplete="list"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={24}
              readOnly={full}
              placeholder={full ? "" : value.length === 0 ? label : morePlaceholder}
              className={cn(
                "h-5 bg-transparent text-body text-text caret-primary outline-none placeholder:text-text-muted",
                // As wide as its text or placeholder, so that it wraps only when that does not fit.
                full ? "w-px" : "min-w-8 flex-auto [field-sizing:content]",
              )}
              value={text}
              onChange={(e) => type(e.target.value)}
              onKeyDown={onKeyDown}
              onFocus={() => text && setOpen(true)}
              onBlur={() => setOpen(false)}
            />
          </Popover.Anchor>
        </div>
        <Popover.Portal>
          <Popover.Content
            data-slot="tag-menu"
            align="start"
            alignOffset={-14}
            sideOffset={14}
            collisionPadding={8}
            className="z-50 flex w-70 flex-col gap-0.5 rounded-md border border-border-color bg-surface-raised p-1 text-text shadow-menu"
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onInteractOutside={(e) => {
              if (root.current?.contains(e.target as Node)) e.preventDefault();
            }}
            // Keeps the focus in the field while an option is pressed.
            onMouseDown={(e) => e.preventDefault()}
          >
            <p className="flex h-6 items-center px-2 text-caption text-text-muted">Tags on the Hub</p>
            <ul id={listId} role="listbox" aria-label="Tags on the Hub" className="flex flex-col gap-0.5">
              {options.map((option, i) => (
                <li
                  key={option.label}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className="flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-sm px-2 text-body hover:bg-accent aria-selected:bg-accent [@media(pointer:coarse)]:h-11"
                  onClick={() => pick(option.tag)}
                >
                  <option.icon className="shrink-0" />
                  <span className="truncate">{option.label}</span>
                </li>
              ))}
            </ul>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <p id={hintId} className="text-body-sm text-text-muted">
        {hint}
      </p>
    </div>
  );
}
