import { ApiError } from "../api/client";

export const UNEXPECTED = "Oops! Something happened, try again later?";

/** Wording of contracts/ui.md, by the code the API sends. */
const BY_CODE: Record<string, string> = {
  email_not_confirmed: "Confirm your email before you log in.",
  account_not_moved: "Your account needs attention before you can log in. Contact the person who runs this server.",
  use_password: "This email already has an account. Log in with your password, then link Google in Security.",
  link_expired: "This link has expired.",
  second_step_required: "Finish signing in with your second step.",
  confirm_identity: "Confirm it is you to continue.",
};

/** Why Google sent the browser back, by the `error` in the address. */
const GOOGLE_PROBLEMS: Record<string, string> = {
  use_password: BY_CODE.use_password!,
  cancelled: "Google sign-in was cancelled.",
  already_linked: "That Google account is already linked to another user.",
  email_unavailable: "Google has not verified that email address.",
};

export const googleProblem = (error: string) => GOOGLE_PROBLEMS[error] ?? "Google sign-in did not work. Try again.";

export const NOT_CONFIGURED = {
  google: "Google sign-in is not available on this server.",
  sms: "Text messages are not available on this server.",
};

/** A user-friendly message chosen from the HTTP status and what the user was doing. */
export function friendlyMessage(error: unknown, action: string): string {
  if (!(error instanceof ApiError)) return UNEXPECTED;
  if (error.code && BY_CODE[error.code]) return BY_CODE[error.code]!;
  switch (error.status) {
    case 400:
      return error.serverMessage ?? `We could not ${action}. Please check your input.`;
    case 401:
      return action === "log in"
        ? "Email or password is incorrect."
        : "Your session has ended. Please log in again.";
    case 403:
      return `You do not have permission to ${action}.`;
    case 404:
      return "We could not find what you were looking for.";
    case 409:
      return error.serverMessage ?? `We could not ${action} because of a conflicting change.`;
    case 429:
      return `Please wait ${error.retryAfter ?? 60} seconds and try again.`;
    default:
      return UNEXPECTED;
  }
}
