import type { CoachingRequest } from "@pwr-bldr/shared";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useDeclineRequest } from "../../api/coaching";
import { friendlyMessage } from "../../lib/errorMessages";
import { profilePath } from "../../lib/profilePath";
import { Avatar } from "../ui/avatar";
import { Button } from "../ui/button";
import { AcceptRequestDialog } from "./AcceptRequestDialog";
import { formatDate } from "./parts";

/** People who asked for coaching and wait for an answer (009 FR-066). Not drawn. */
export function CoachingRequests({ requests }: { requests: CoachingRequest[] }) {
  const [accepting, setAccepting] = useState<CoachingRequest | null>(null);
  const decline = useDeclineRequest();
  return (
    <section data-slot="coaching-requests" aria-label="Coaching requests" className="flex flex-col gap-3">
      <h2 className="text-h3 text-text">Coaching requests</h2>
      <ul className="flex flex-col gap-2">
        {requests.map((request) => (
          <li
            key={request.id}
            className="flex min-w-0 flex-col gap-3 rounded-md border border-border-color bg-surface px-4 py-3 md:flex-row md:items-center"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Avatar src={null} handle={request.handle} className="size-8 bg-surface-raised text-caption" />
              <div className="flex min-w-0 flex-col">
                <Link
                  to={profilePath(`@${request.handle}`)}
                  className="relative truncate rounded-sm text-body-strong text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus"
                >
                  @{request.handle}
                </Link>
                <p className="text-body-sm text-text-muted">Asked on {formatDate(request.createdAt)}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" aria-label={`Accept @${request.handle}`} onClick={() => setAccepting(request)}>
                Accept
              </Button>
              <Button
                variant="ghost"
                aria-label={`Decline @${request.handle}`}
                disabled={decline.isPending}
                onClick={() =>
                  decline.mutate(request.id, {
                    onSuccess: () => toast.success(`Declined @${request.handle}.`),
                    onError: (error) => toast.error(friendlyMessage(error, "decline the request")),
                  })
                }
              >
                Decline
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {accepting && <AcceptRequestDialog request={accepting} onClose={() => setAccepting(null)} />}
    </section>
  );
}
