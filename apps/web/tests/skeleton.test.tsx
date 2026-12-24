import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Skeleton, SkeletonRegion } from "../src/components/ui/skeleton";

describe("skeletons", () => {
  it("mark the region busy and name it for screen readers", () => {
    const { container } = render(
      <SkeletonRegion data-slot="progress-loading">
        <Skeleton className="h-24" />
      </SkeletonRegion>,
    );
    expect(container.firstElementChild).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Loading")).toHaveClass("sr-only");
  });

  it("hide the blocks and stop their motion when asked to", () => {
    const { container } = render(<Skeleton className="h-24" />);
    const block = container.firstElementChild!;
    expect(block).toHaveAttribute("aria-hidden", "true");
    expect(block).toHaveClass("animate-pulse", "motion-reduce:animate-none", "h-24");
  });
});
