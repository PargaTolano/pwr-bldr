import { Router } from "express";
import { hubQuery, hubTagsQuery } from "./schema";
import * as service from "./service";

export const hubRouter = Router();

hubRouter.get("/hub/programs", async (req, res) => {
  res.json(await service.listPrograms(hubQuery.parse(req.query)));
});

hubRouter.get("/hub/tags", async (req, res) => {
  res.json(await service.suggestTags(hubTagsQuery.parse(req.query).q));
});
