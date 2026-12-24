import { Router } from "express";
import { userId } from "../../middleware/requireAuth";
import { hubQuery, hubTagsQuery, ratingInput } from "./schema";
import * as service from "./service";

export const hubRouter = Router();

hubRouter.get("/hub/programs", async (req, res) => {
  res.json(await service.listPrograms(hubQuery.parse(req.query)));
});

hubRouter.get("/hub/tags", async (req, res) => {
  res.json(await service.suggestTags(hubTagsQuery.parse(req.query).q));
});

hubRouter.put("/programs/:id/rating", async (req, res) => {
  const { stars } = ratingInput.parse(req.body);
  res.json(await service.rateProgram(userId(req), String(req.params.id), stars));
});

hubRouter.delete("/programs/:id/rating", async (req, res) => {
  res.json(await service.removeRating(userId(req), String(req.params.id)));
});
