import { type Progress, progressTone } from "../lib/programSummary";
import { Icon } from "./Icon";
import { Badge } from "./ui/badge";

/**
 * Completed sets out of all sets (FR-019a), drawn as a Status badge: Completed style with a check
 * when every set is done, otherwise the Pending style with its dot.
 */
export function ProgressPill({ progress, unit, className }: { progress: Progress; unit: string; className?: string }) {
  const done = progressTone(progress) === "success";
  return (
    <Badge tone={done ? "success" : "neutral"} className={className}>
      {done ? <Icon.Check /> : <span aria-hidden="true" className="size-1.5 rounded-full bg-text-muted" />}
      {`${progress.done}/${progress.total} ${unit}`}
    </Badge>
  );
}
