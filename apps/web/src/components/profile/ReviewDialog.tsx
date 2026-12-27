import { type PublicProfile, REVIEW_MAX } from "@pwr-bldr/shared";
import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { useDeleteReview, useSaveReview } from "../../api/profile";
import { friendlyMessage } from "../../lib/errorMessages";
import { ConfirmDialog } from "../ConfirmDialog";
import { Modal } from "../Modal";
import { Button } from "../ui/button";
import { RatingInput } from "../ui/rating-input";
import { Textarea } from "../ui/textarea";

/** Writes, edits or removes the viewer's one review of this coach (009 FR-059, FR-060). Not drawn. */
export function ReviewDialog({ profile, onClose }: { profile: PublicProfile; onClose: () => void }) {
  const { review, reviewProgram } = profile.viewer;
  const [stars, setStars] = useState(review?.stars ?? null);
  const [text, setText] = useState(review?.text ?? "");
  const [missing, setMissing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const save = useSaveReview(profile.handle);
  const remove = useDeleteReview(profile.handle);
  const id = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (stars === null) return setMissing(true);
    save.mutate(
      { stars, text },
      {
        onSuccess: () => {
          toast.success(review ? "Review saved." : "Review sent.");
          onClose();
        },
        onError: (error) => toast.error(friendlyMessage(error, "save your review")),
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      width="narrow"
      title={review ? "Edit your review" : `Review ${profile.handle}`}
      description={`Everyone can see it, with your handle, how long you were coached and the program “${reviewProgram}”.`}
      footer={
        <>
          {review && (
            <Button variant="danger" className="mr-auto" onClick={() => setRemoving(true)}>
              Remove
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={id} disabled={save.isPending}>
            {review ? "Save review" : "Send review"}
          </Button>
        </>
      }
    >
      <form id={id} className="flex flex-col gap-4" onSubmit={submit}>
        <div className="flex flex-col gap-1">
          <RatingInput
            label="Your rating"
            value={stars}
            onPick={(next) => {
              setStars(next);
              setMissing(false);
            }}
          />
          {missing && (
            <p role="alert" className="text-body text-danger">
              Choose 1 to 5 stars.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2 text-caption text-text-muted">
            <label htmlFor={`${id}-text`}>Your review (optional)</label>
            <span aria-hidden="true">
              {text.length}/{REVIEW_MAX}
            </span>
          </div>
          <Textarea id={`${id}-text`} rows={4} maxLength={REVIEW_MAX} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
      </form>
      <ConfirmDialog
        open={removing}
        title="Remove your review?"
        description="Your stars and text are deleted. You can write a new review later."
        confirmLabel="Remove"
        onCancel={() => setRemoving(false)}
        onConfirm={() => {
          setRemoving(false);
          remove.mutate(undefined, {
            onSuccess: () => {
              toast.success("Review removed.");
              onClose();
            },
            onError: (error) => toast.error(friendlyMessage(error, "remove your review")),
          });
        }}
      />
    </Modal>
  );
}
