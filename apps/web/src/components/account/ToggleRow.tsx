import { useId } from "react";
import { ToggleSwitch } from "../ui/toggle-switch";

/** One on/off option with what it does (design "Toggle row"). */
export function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  return (
    <div className="flex items-center gap-4 border-t border-border-color py-4">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p id={titleId} className="text-body-strong text-text">
          {title}
        </p>
        <p id={descriptionId} className="text-body-sm text-text-muted">
          {description}
        </p>
      </div>
      <ToggleSwitch
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        checked={checked}
        onCheckedChange={onChange}
      />
    </div>
  );
}
