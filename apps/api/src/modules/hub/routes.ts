import { Router } from "express";
import { hubQuery } from "./schema";
import * as service from "./service";

export const hubRouter = Router();

hubRouter.get("/hub/programs", async (req, res) => {
  res.json(await service.listPrograms(hubQuery.parse(req.query)));
});
