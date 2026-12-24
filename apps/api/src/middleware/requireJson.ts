import type { RequestHandler } from "express";
import { badRequest } from "./errorHandler";
import { isUpload } from "./upload";

/**
 * CSRF defence with SameSite=Lax: changing requests must declare a JSON body. The two upload
 * routes take multipart with a custom header instead.
 */
const UPLOADS = ["POST /api/exercises", "PUT /api/account/profile"];

export const requireJson: RequestHandler = (req, _res, next) => {
  const changes = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
  const upload = UPLOADS.includes(`${req.method} ${req.path}`) && isUpload(req);
  if (changes && !upload && !req.headers["content-type"]?.startsWith("application/json")) {
    throw badRequest("Requests that change data must be sent as JSON.");
  }
  next();
};
