import type { RequestHandler } from "express";
import { badRequest } from "./errorHandler";

/** CSRF defence with SameSite=Lax: changing requests must declare a JSON body. */
export const requireJson: RequestHandler = (req, _res, next) => {
  const changes = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
  if (changes && !req.headers["content-type"]?.startsWith("application/json")) {
    throw badRequest("Requests that change data must be sent as JSON.");
  }
  next();
};
