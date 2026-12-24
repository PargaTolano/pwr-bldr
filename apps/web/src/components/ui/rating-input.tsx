import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "../Icon";

const STARS = [1, 2, 3, 4, 5];

/**
 * Five stars as a radio group (design "Rating input", node 16224). The arrows only move, and Enter,
 * Space or a click picks: each pick is saved, so moving must not choose.
 */
export function RatingInput({
  value,
  onPick,
  disabled,
  label,
}: {
  value: number | null;
  onPick: (stars: number) => void;
  disabled?: boolean;
  label: string;
}) {
  const [current, setCurrent] = useState(value ?? 1);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = ((current - 1 + step + STARS.length) % STARS.length) + 1;
    setCurrent(next);
    buttons.current[next - 1]?.focus();
  };

  return (
    <div role="radiogroup" aria-label={label} data-slot="rating-input" className="flex" onKeyDown={onKeyDown}>
      {STARS.map((stars) => (
        <button
          key={stars}
          ref={(node) => {
            buttons.current[stars - 1] = node;
          }}
          type="button"
          role="radio"
          aria-checked={value === stars}
          aria-label={stars === 1 ? "1 star" : `${stars} stars`}
          tabIndex={current === stars ? 0 : -1}
          disabled={disabled}
          className="flex size-11 cursor-pointer items-center justify-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default disabled:opacity-50"
          onFocus={() => setCurrent(stars)}
          onClick={() => onPick(stars)}
        >
          <Icon.Star size={24} className={cn(value !== null && stars <= value ? "fill-current text-warning" : "text-text-muted")} />
        </button>
      ))}
    </div>
  );
}
