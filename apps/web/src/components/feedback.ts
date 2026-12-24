import type { FeedbackChange, ProgramRole } from "@pwr-bldr/shared";
import { createContext, useContext } from "react";

/** Feedback outside editing mode (FR-025, FR-026). Absent while editing: the draft takes it. */
export interface ViewFeedback {
  role: ProgramRole;
  record: (setId: string, change: FeedbackChange) => void;
}

export const FeedbackContext = createContext<ViewFeedback | null>(null);
export const useViewFeedback = () => useContext(FeedbackContext);

export const canGiveFeedback = (role: ProgramRole) => role === "OWNER" || role === "FULL" || role === "TRAINEE";
