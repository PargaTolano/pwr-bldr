import type { PublicProfile } from "@pwr-bldr/shared";
import { toast } from "sonner";
import { useCancelRequest, useRequestCoaching } from "../../api/profile";
import { friendlyMessage } from "../../lib/errorMessages";
import { Icon } from "../Icon";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";

/** Asks for coaching, or takes the question back (009 FR-064, FR-065). */
export function RequestButton({ profile }: { profile: PublicProfile }) {
  const { canRequest, requestId } = profile.viewer;
  const request = useRequestCoaching(profile.handle);
  const cancel = useCancelRequest(profile.handle);

  if (requestId) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" className="w-full" disabled={cancel.isPending}>
            <Icon.Check />
            Request sent
            <Icon.ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem
            onSelect={() =>
              cancel.mutate(requestId, {
                onSuccess: () => toast.success("Request cancelled."),
                onError: (error) => toast.error(friendlyMessage(error, "cancel your request")),
              })
            }
          >
            Cancel request
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
  if (!canRequest) return null;
  return (
    <Button
      className="w-full"
      disabled={request.isPending}
      onClick={() =>
        request.mutate(undefined, {
          onSuccess: () => toast.success(`Request sent to ${profile.handle}.`),
          onError: (error) => toast.error(friendlyMessage(error, "request coaching")),
        })
      }
    >
      Request coaching
    </Button>
  );
}
