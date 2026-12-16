import { ApiError } from "../api/client";

export const UNEXPECTED = "Oops! Something happened, try again later?";

/** A user-friendly message chosen from the HTTP status and what the user was doing. */
export function friendlyMessage(error: unknown, action: string): string {
  if (!(error instanceof ApiError)) return UNEXPECTED;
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
    default:
      return UNEXPECTED;
  }
}
