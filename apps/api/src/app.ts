import { join } from "node:path";
import express, { Router } from "express";
import { errorHandler, notFound } from "./middleware/errorHandler";
import { logger } from "./middleware/logger";
import { requireAuth } from "./middleware/requireAuth";
import { requireJson } from "./middleware/requireJson";
import { coachingRouter } from "./modules/coaching/routes";
import { historyRouter } from "./modules/history/routes";
import { hubRouter } from "./modules/hub/routes";
import { programsRouter } from "./modules/programs/routes";
import { sharesRouter } from "./modules/shares/routes";
import { authRouter } from "./modules/users/routes";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // The proxies in front (only Vite by default): the caller's address is the one they forward.
  app.set("trust proxy", Number(process.env.PROXY_HOPS ?? 1));
  app.use(logger);
  app.use(express.json({ limit: "5mb" }));
  app.use(requireJson);

  const api = Router();
  api.use(authRouter); // register and login are public; the router guards its own routes
  api.use(requireAuth);
  api.use(
    "/exercise-images",
    express.static(join(process.env.EXERCISE_DATA_DIR ?? "exercise-data", "exercises"), {
      index: false,
      redirect: false,
    }),
  );
  api.use(programsRouter);
  api.use(historyRouter);
  api.use(hubRouter);
  api.use(sharesRouter);
  api.use(coachingRouter);
  app.use("/api", api);

  app.use(() => {
    throw notFound();
  });
  app.use(errorHandler);
  return app;
}
