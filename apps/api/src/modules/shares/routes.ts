import { Router } from "express";
import { z } from "zod";
import { notFound } from "../../middleware/errorHandler";
import { userId } from "../../middleware/requireAuth";
import { shareInput } from "./schema";
import * as service from "./service";

const uuidParam = (value: unknown, message: string): string => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw notFound(message);
  return parsed.data;
};
const programId = (value: unknown) => uuidParam(value, "Program not found.");

export const sharesRouter = Router();

sharesRouter.get("/programs/:id/shares", async (req, res) => {
  res.json(await service.listShares(userId(req), programId(req.params.id)));
});

sharesRouter.post("/programs/:id/shares", async (req, res) => {
  const id = programId(req.params.id);
  const input = shareInput.parse(req.body);
  res.status(201).json(await service.share(userId(req), id, input));
});

sharesRouter.delete("/programs/:id/shares/:shareId", async (req, res) => {
  const id = programId(req.params.id);
  const shareId = uuidParam(req.params.shareId, "Share not found.");
  const result = await service.revoke(userId(req), id, shareId);
  if (result) res.json(result);
  else res.status(204).end();
});
