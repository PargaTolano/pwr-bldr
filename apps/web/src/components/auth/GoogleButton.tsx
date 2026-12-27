import { localPath } from "@pwr-bldr/shared";
import { useState } from "react";
import { useLocation } from "react-router";
import { useAuthConfig } from "../../api/auth";
import { googleProblem, NOT_CONFIGURED } from "../../lib/errorMessages";
import { googleUrl, useGooglePopup } from "../../lib/google";
import { useNext, withNext } from "../../lib/next";
import { Button } from "../ui/button";
import { ServiceButton } from "./ServiceButton";

const LABEL = "Continue with Google";

/** On the signed-out screens: Google takes the whole page and comes back to the same one. */
export function GoogleButton() {
  const config = useAuthConfig();
  const { pathname } = useLocation();
  const back = localPath.safeParse(withNext(pathname, useNext())).data ?? pathname;
  if (!config.data?.google) return <ServiceButton unavailable={NOT_CONFIGURED.google}>{LABEL}</ServiceButton>;
  return (
    <Button asChild variant="secondary" className="w-full">
      <a href={googleUrl({ purpose: "login", returnTo: back })}>{LABEL}</a>
    </Button>
  );
}

/** In a dialog: Google opens beside the page, so that a draft stays (FR-029). */
export function GooglePopupButton({ onSignedIn }: { onSignedIn: () => void }) {
  const config = useAuthConfig();
  const { pathname } = useLocation();
  const [problem, setProblem] = useState("");
  const open = useGooglePopup(({ error }) => (error ? setProblem(googleProblem(error)) : onSignedIn()));

  if (!config.data) return null;
  return (
    <>
      <ServiceButton
        unavailable={config.data.google ? undefined : NOT_CONFIGURED.google}
        onClick={() => {
          setProblem("");
          open(googleUrl({ purpose: "login", returnTo: pathname, popup: "1" }));
        }}
      >
        {LABEL}
      </ServiceButton>
      {problem && (
        <p role="alert" className="text-body text-danger">
          {problem}
        </p>
      )}
    </>
  );
}
