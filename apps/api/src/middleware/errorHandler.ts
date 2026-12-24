import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AuthUnavailable } from "../lib/supabase/client";

import type { ErrorCode } from "@pwr-bldr/shared";

export type FieldErrors = Record<string, string[]>;

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors?: FieldErrors,
    /** Tells the web which case this is (contracts/api.md of 008, 009 research R6). */
    readonly code?: ErrorCode,
    /** Seconds, with status 429. */
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, fieldErrors?: FieldErrors) =>
  new HttpError(400, message, fieldErrors);
export const unauthorized = (message = "Please log in to continue.") =>
  new HttpError(401, message);
export const forbidden = (message = "You do not have permission to do that.") =>
  new HttpError(403, message);
export const notFound = (message = "Not found.") => new HttpError(404, message);
export const conflict = (message: string, code?: ErrorCode) =>
  new HttpError(409, message, undefined, code);
export const coded = (status: number, code: ErrorCode, message: string) =>
  new HttpError(status, message, undefined, code);
export const wait = (seconds: number) =>
  new HttpError(429, `Please wait ${seconds} seconds and try again.`, undefined, "wait", seconds);

export function toFieldErrors(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
  prefix = "",
): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const path = prefix + issue.path.map(String).join(".");
    (out[path] ??= []).push(issue.message);
  }
  return out;
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof HttpError) {
    const { message, fieldErrors, code, retryAfter } = error;
    res.status(error.status).json({ message, fieldErrors, code, retryAfter });
    return;
  }
  if (error instanceof AuthUnavailable) {
    console.error(error.message);
    res.status(503).json({ message: "We could not check your sign-in. Try again in a moment." });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({
      message: "Please check the highlighted fields.",
      fieldErrors: toFieldErrors(error.issues),
    });
    return;
  }
  // Body parser failures (malformed JSON, payload too large) carry a client status.
  if (typeof error?.type === "string" && error.status >= 400 && error.status < 500) {
    res.status(400).json({ message: "The request could not be read." });
    return;
  }
  console.error(error);
  res.status(500).json({ message: "Oops! Something happened, try again later?" });
};
