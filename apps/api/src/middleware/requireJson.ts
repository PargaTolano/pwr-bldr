import type { RequestHandler } from "express";
import { badRequest } from "./errorHandler";
import { isUpload } from "./upload";

/**
 * CSRF defence with SameSite=Lax: changing requests must declare a JSON body. The one upload
 * route takes multipart with a custom header instead.
 */
export const requireJson: RequestHandler = (req, _res, next) => {
  const changes = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
  const upload = req.method === "POST" && req.path === "/api/exercises" && isUpload(req);
  if (changes && !upload && !req.headers["content-type"]?.startsWith("application/json")) {
    throw badRequest("Requests that change data must be sent as JSON.");
  }
  next();
};
