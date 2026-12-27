import { Router } from "express";
import { z } from "zod";
import { PROGRAM_NOT_FOUND } from "../../lib/access/programAccess";
import { notFound } from "../../middleware/errorHandler";
import { userId } from "../../middleware/requireAuth";
import { acceptRequestInput, coachingRequestInput, progressQuery, reviewInput, traineesQuery } from "./schema";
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

const requestId = (value: unknown): string => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw notFound("Request not found.");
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

coachingRouter.get("/coaching/reviews/:handle", async (req, res) => {
  res.json({ reviews: await service.remainingReviews(String(req.params.handle)) });
});

coachingRouter.put("/coaching/reviews/:handle", async (req, res) => {
  const input = reviewInput.parse(req.body);
  await service.saveReview(userId(req), String(req.params.handle), input);
  res.json(input);
});

coachingRouter.delete("/coaching/reviews/:handle", async (req, res) => {
  await service.deleteReview(userId(req), String(req.params.handle));
  res.status(204).end();
});

coachingRouter.post("/coaching/requests", async (req, res) => {
  const { handle } = coachingRequestInput.parse(req.body);
  res.status(201).json(await service.requestCoaching(userId(req), handle));
});

coachingRouter.delete("/coaching/requests/:id", async (req, res) => {
  await service.cancelRequest(userId(req), requestId(req.params.id));
  res.status(204).end();
});

coachingRouter.post("/coaching/requests/:id/accept", async (req, res) => {
  const { programId } = acceptRequestInput.parse(req.body);
  res.json(await service.acceptRequest(userId(req), requestId(req.params.id), programId));
});

coachingRouter.post("/coaching/requests/:id/decline", async (req, res) => {
  await service.declineRequest(userId(req), requestId(req.params.id));
  res.status(204).end();
});
