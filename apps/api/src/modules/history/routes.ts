import { Router } from "express";
import { z } from "zod";
import { notFound } from "../../middleware/errorHandler";
import { userId } from "../../middleware/requireAuth";
import * as service from "./service";

const programId = (value: unknown): string => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw notFound("Program not found.");
  return parsed.data;
};

export const historyRouter = Router();

historyRouter.get("/programs/:id/history", async (req, res) => {
  res.json(await service.listHistory(userId(req), programId(req.params.id)));
});

historyRouter.get("/programs/:id/history/verify", async (req, res) => {
  res.json(await service.verifyHistory(userId(req), programId(req.params.id)));
});
