import type { CoachingRequest } from "@pwr-bldr/shared";
import { type FormEvent, useId, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useAcceptRequest } from "../../api/coaching";
import { ApiError } from "../../api/client";
import { usePrograms } from "../../api/programs";
import { friendlyMessage } from "../../lib/errorMessages";
import { Field } from "../Field";
import { Modal } from "../Modal";
import { LEVEL_HINTS } from "../ShareDialog";
import { Button } from "../ui/button";
import { NativeSelect } from "../ui/native-select";
import { Skeleton, SkeletonRegion } from "../ui/skeleton";

/** Coaching starts with one of the coach's own programs, shared as a trainee share (009 FR-067). */
export function AcceptRequestDialog({ request, onClose }: { request: CoachingRequest; onClose: () => void }) {
  const programs = usePrograms();
  const accept = useAcceptRequest();
  const [programId, setProgramId] = useState("");
  const [missing, setMissing] = useState(false);
  const id = useId();
  // Coached copies belong to other people's coaching.
  const own = programs.data?.filter((program) => program.relation === "OWNED");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!programId) return setMissing(true);
    accept.mutate(
      { id: request.id, programId },
      {
        onSuccess: () => {
          toast.success(`You now coach @${request.handle}.`);
          onClose();
        },
        onError: (error) => {
          toast.error(friendlyMessage(error, "accept the request"));
          // Answered or withdrawn meanwhile: nothing is left to accept. Otherwise another program may do.
          if (error instanceof ApiError && (error.code === "REQUEST_RESOLVED" || error.status === 404)) onClose();
        },
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      width="narrow"
      title={`Coach @${request.handle}`}
      description={own?.length === 0 ? undefined : "Choose the program to start with."}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={id} disabled={!own?.length || accept.isPending}>
            Accept
          </Button>
        </>
      }
    >
      {programs.isPending && (
        <SkeletonRegion>
          <Skeleton className="h-15" />
        </SkeletonRegion>
      )}
      {programs.isError && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(programs.error, "load your programs")}
        </p>
      )}
      {own?.length === 0 && (
        <p className="text-body text-text">
          You have no program to share yet.{" "}
          <Link to="/programs" className="rounded-sm text-primary underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-focus">
            Create one
          </Link>{" "}
          first.
        </p>
      )}
      {!!own?.length && (
        <form id={id} noValidate className="flex flex-col gap-4" onSubmit={submit}>
          <Field label="Program" error={missing ? "Choose a program." : undefined}>
            {(props) => (
              <NativeSelect
                {...props}
                className="w-full"
                value={programId}
                onChange={(e) => {
                  setProgramId(e.target.value);
                  setMissing(false);
                }}
              >
                <option value="" disabled>
                  Choose a program
                </option>
                {own.map((program) => (
                  <option key={program.id} value={program.id}>
                    {program.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <p className="text-body text-text-muted">{LEVEL_HINTS.TRAINEE}</p>
        </form>
      )}
    </Modal>
  );
}
