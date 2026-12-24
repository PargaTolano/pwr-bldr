import { cn } from "../../lib/cn";
import { initials } from "../../lib/handle";

/**
 * A user's picture cut to a circle, or the initials of their handle when there is none. Decorative:
 * the handle is written beside it. Size, fill and type style come from `className`.
 */
export function Avatar({
  src,
  handle,
  letters = 2,
  className,
  ...props
}: React.ComponentProps<"span"> & { src: string | null | undefined; handle: string; letters?: 1 | 2 }) {
  return (
    <span
      aria-hidden="true"
      className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full text-text", className)}
      {...props}
    >
      {src ? <img src={src} alt="" className="size-full object-cover" /> : initials(handle, letters)}
    </span>
  );
}
