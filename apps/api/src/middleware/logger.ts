import type { RequestHandler } from "express";

/** Logs method, path, status and duration. Never bodies or passwords. */
export const logger: RequestHandler = (req, res, next) => {
  const start = Date.now();
  const path = req.originalUrl.split("?")[0];
  res.on("finish", () => {
    if (process.env.NODE_ENV !== "test") {
      console.log(`${req.method} ${path} ${res.statusCode} ${Date.now() - start}ms`);
    }
  });
  next();
};
