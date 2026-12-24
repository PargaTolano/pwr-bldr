import { Icon } from "../Icon";
import { Notice } from "../ui/notice";

/** Told to the new owner until dismissed (009 FR-035; design node 16753). */
export function CoachingEndedNotice({ coach, onDismiss }: { coach: string; onDismiss: () => void }) {
  return (
    <Notice icon={<Icon.Check />} title="Coaching ended. This program is yours now." onDismiss={onDismiss}>
      You own this copy, so you can edit, copy and share it even though it is private. {coach} no longer has
      access.
    </Notice>
  );
}
