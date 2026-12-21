import { Router } from "express";
import { z } from "zod";
import { estimateOneRepMax } from "../../lib/calc/oneRepMax";
import { badRequest, notFound } from "../../middleware/errorHandler";
import { userId } from "../../middleware/requireAuth";
import { exerciseUpload } from "../../middleware/upload";
import {
  calcPreviewInput,
  createExerciseInput,
  createProgramInput,
  exerciseSearchQuery,
  feedbackInput,
  oneRepMaxInput,
  progressQuery,
  saveProgramInput,
} from "./schema";
import * as service from "./service";

const programId = (value: unknown): string => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw notFound("Program not found.");
  return parsed.data;
};

const exerciseId = (value: unknown): string => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw notFound(service.EXERCISE_NOT_FOUND);
  return parsed.data;
};

const json = (text: unknown): unknown => {
  try {
    return JSON.parse(String(text));
  } catch {
    throw badRequest("The request could not be read.");
  }
};

export const programsRouter = Router();

programsRouter.get("/programs", async (req, res) => {
  res.json(await service.listPrograms(userId(req)));
});

programsRouter.post("/programs", async (req, res) => {
  const input = createProgramInput.parse(req.body);
  res.status(201).json(await service.createProgram(userId(req), input));
});

programsRouter.get("/programs/:id", async (req, res) => {
  res.json(await service.getProgram(userId(req), programId(req.params.id)));
});

programsRouter.put("/programs/:id/content", async (req, res) => {
  const id = programId(req.params.id);
  const input = saveProgramInput.parse(req.body);
  res.json(await service.saveContent(userId(req), id, input));
});

programsRouter.patch("/programs/:id/sets/:setId/feedback", async (req, res) => {
  const id = programId(req.params.id);
  const parsed = z.uuid().safeParse(req.params.setId);
  if (!parsed.success) throw notFound("Set not found.");
  const input = feedbackInput.parse(req.body);
  res.json(await service.writeFeedback(userId(req), id, parsed.data, input));
});

programsRouter.post("/programs/:id/copy", async (req, res) => {
  res.status(201).json(await service.copyToMyPrograms(userId(req), programId(req.params.id)));
});

programsRouter.delete("/programs/:id", async (req, res) => {
  await service.deleteProgram(userId(req), programId(req.params.id));
  res.status(204).end();
});

programsRouter.post("/calc/one-rep-max", (req, res) => {
  const { weight, reps } = oneRepMaxInput.parse(req.body);
  res.json(estimateOneRepMax(weight, reps));
});

programsRouter.post("/calc/preview", (req, res) => {
  res.json({ results: service.previewCalculations(calcPreviewInput.parse(req.body)) });
});

programsRouter.get("/exercises", async (req, res) => {
  const { query, limit } = exerciseSearchQuery.parse(req.query);
  res.json(await service.searchExercises(userId(req), query, limit));
});

programsRouter.get("/exercises/:id", async (req, res) => {
  res.json(await service.getExercise(userId(req), exerciseId(req.params.id)));
});

programsRouter.post("/exercises", exerciseUpload, async (req, res) => {
  const input = createExerciseInput.parse(json(req.body?.data));
  const files = Array.isArray(req.files) ? req.files.map((file) => file.buffer) : [];
  res.status(201).json(await service.createExercise(userId(req), input, files));
});

programsRouter.get("/uploads/exercises/:exerciseId/:file", async (req, res, next) => {
  const file = String(req.params.file);
  const root = await service.findExerciseImage(userId(req), exerciseId(req.params.exerciseId), file);
  res.sendFile(file, { root, headers: { "X-Content-Type-Options": "nosniff" } }, (error) => {
    if (error) next(res.headersSent ? error : notFound());
  });
});

programsRouter.get("/progress/exercises", async (req, res) => {
  res.json(await service.listOwnProgressExercises(userId(req)));
});

programsRouter.get("/progress", async (req, res) => {
  const query = progressQuery.parse(req.query);
  res.json(await service.getOwnProgress(userId(req), query));
});
