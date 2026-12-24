import { Router } from "express";
import { z } from "zod";
import { PROGRAM_NOT_FOUND } from "../../lib/access/programAccess";
import { notFound } from "../../middleware/errorHandler";
import { userId } from "../../middleware/requireAuth";
import { progressQuery, traineesQuery } from "./schema";
import * as service from "./service";

/** Ending coaching and the reads for coaches. Revoking a trainee share also ends it (shares). */
export const coachingRouter = Router();

const traineeId = (value: unknown): string => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw notFound(service.TRAINEE_NOT_FOUND);
  return parsed.data;
};

const programId = (value: unknown): string => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw notFound(PROGRAM_NOT_FOUND);
  return parsed.data;
};

coachingRouter.post("/programs/:id/coaching/end", async (req, res) => {
  res.json(await service.endByRequest(userId(req), programId(req.params.id)));
});

coachingRouter.post("/programs/:id/coaching/dismiss-notice", async (req, res) => {
  await service.dismissNotice(userId(req), programId(req.params.id));
  res.status(204).end();
});

coachingRouter.get("/coaching/trainees", async (req, res) => {
  const { today, timeZone } = traineesQuery.parse(req.query);
  res.json(await service.listTrainees(userId(req), today, timeZone));
});

coachingRouter.get("/coaching/trainees/:traineeId/progress/exercises", async (req, res) => {
  res.json(await service.listTraineeProgressExercises(userId(req), traineeId(req.params.traineeId)));
});

coachingRouter.get("/coaching/trainees/:traineeId/progress", async (req, res) => {
  const id = traineeId(req.params.traineeId);
  const query = progressQuery.parse(req.query);
  res.json(await service.getTraineeProgress(userId(req), id, query));
});
