import type { SecondStep as Step } from "@pwr-bldr/shared";
import { useState } from "react";
import { useSignedInAgain } from "../api/auth";
import { api, ApiError } from "../api/client";
import { friendlyMessage } from "../lib/errorMessages";
import { GooglePopupButton } from "./auth/GoogleButton";
import { SecondStep } from "./auth/SecondStep";
import { AuthForm } from "./AuthForm";
import { Modal } from "./Modal";
import { Button } from "./ui/button";

const SAVE_DESCRIPTION = "Your session has ended. Your changes are kept while you log in again.";

/** Logging in here keeps the page, and so the draft, mounted. */
export function ReauthDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const again = useSignedInAgain();
  const [step, setStep] = useState<Step | null>(null);
  const [problem, setProblem] = useState<unknown>(null);

  const finish = () => again.mutate(undefined, { onSuccess });
  // A Google popup says only that it is done: the account may still ask for its second step.
  const afterGoogle = () =>
    again.mutate(undefined, {
      onSuccess,
      onError: (error) => {
        if ((error as ApiError).code !== "second_step_required") return setProblem(error);
        api<Step>("GET", "/auth/second-step").then(setStep, setProblem);
      },
    });

  const cancel = (
    <Button variant="ghost" onClick={onClose}>
      Cancel
    </Button>
  );

  if (step) {
    return (
      <Modal open onClose={onClose} title="Finish signing in" description={SAVE_DESCRIPTION} width="narrow" footer={cancel}>
        <SecondStep step={step} onDone={finish} />
      </Modal>
    );
  }
  return (
    <AuthForm
      mode="login"
      onSuccess={onSuccess}
      onSecondStep={setStep}
      layout={(form, submit) => (
        <Modal
          open
          onClose={onClose}
          title="Log in to save"
          description={SAVE_DESCRIPTION}
          footer={
            <>
              {cancel}
              {submit}
            </>
          }
        >
          {form}
          <GooglePopupButton onSignedIn={afterGoogle} />
          {!!problem && (
            <p role="alert" className="text-body text-danger">
              {friendlyMessage(problem, "log in")}
            </p>
          )}
        </Modal>
      )}
    />
  );
}
