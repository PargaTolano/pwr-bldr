import type { ProgramRole } from "@pwr-bldr/shared";
import { Icon } from "../Icon";
import { Notice } from "../ui/notice";

/** Why the copy button is missing, for those who were given the program (009 R-06). */
export function CopyNotice({ role }: { role: ProgramRole }) {
  if (role === "TRAINEE") {
    return (
      <Notice icon={<Icon.Lock />} title="Copying is off while you are coached">
        When coaching ends, this program becomes yours and you can copy it.
      </Notice>
    );
  }
  if (role !== "FULL" && role !== "VIEW_COPY") return null;
  return (
    <Notice icon={<Icon.Lock />} title="Copying is off">
      The owner keeps this program private, so only they can copy it.
    </Notice>
  );
}
