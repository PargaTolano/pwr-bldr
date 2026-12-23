import { Icon } from "./Icon";

/** R-13: shown first on a program, or a trainee's dashboard, when the trainee's account is deleted. */
export function TraineeDeletedNotice({ trainee, what }: { trainee: string; what: string }) {
  return (
    <div
      role="status"
      className="sticky top-0 z-20 flex items-center gap-2 rounded-md border border-warning bg-warning-subtle px-4 py-3 text-body text-warning backdrop-blur"
    >
      <Icon.TriangleAlert className="shrink-0" />
      <span className="min-w-0 wrap-anywhere">
        {trainee}&apos;s account has been deleted. You can still view {what}.
      </span>
    </div>
  );
}
