import { Button } from "../ui/button";

/** Empty state: no performed sets in the window (FR-030). The button only appears when it can help. */
export function ProgressEmpty({ onShowAll }: { onShowAll?: () => void }) {
  return (
    <div
      data-slot="progress-empty"
      className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-color p-8 text-center"
    >
      <p className="text-h3 text-text">No sets logged in this window</p>
      <p className="text-body text-text-muted">Pick a longer time window, or mark sets done in a program.</p>
      {onShowAll && (
        <Button variant="secondary" onClick={onShowAll}>
          Show all time
        </Button>
      )}
    </div>
  );
}
