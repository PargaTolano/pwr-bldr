import { Popover } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { useRateProgram } from "../../api/hub";
import { friendlyMessage } from "../../lib/errorMessages";
import { Icon } from "../Icon";
import { Button } from "../ui/button";
import { RatingInput } from "../ui/rating-input";

/** The caller's rating of a public program, chosen, changed or removed (design "Rate menu", node 16267). */
export function RateMenu({ programId, rating }: { programId: string; rating: number | null }) {
  const [open, setOpen] = useState(false);
  const rate = useRateProgram(programId);
  const title = rating === null ? "Rate this program" : "Your rating";

  const send = (stars: number | null) => {
    setOpen(false);
    if (stars === rating) return;
    rate.mutate(stars, { onError: (error) => toast.error(friendlyMessage(error, "save your rating")) });
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant="secondary" disabled={rate.isPending}>
          <Icon.Star className={rating === null ? undefined : "fill-current text-warning"} />
          {rating === null ? "Rate" : `Your rating: ${rating}`}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          data-slot="rate-menu"
          aria-label={title}
          align="end"
          sideOffset={12}
          collisionPadding={8}
          className="z-50 flex w-[254px] flex-col items-start gap-1 rounded-md border border-border-color bg-surface-raised p-4 shadow-menu"
          onOpenAutoFocus={(event) => {
            // The chosen star, or the first one.
            event.preventDefault();
            (event.currentTarget as HTMLElement).querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus();
          }}
        >
          <p className="text-body-strong text-text">{title}</p>
          <p className="text-body-sm text-text-muted">
            {rating === null ? "Pick 1 to 5 stars." : `${rating} of 5 stars. Pick again to change it.`}
          </p>
          <RatingInput label={title} value={rating} onPick={send} />
          {rating !== null && (
            <Button variant="ghost" onClick={() => send(null)}>
              Remove rating
            </Button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
