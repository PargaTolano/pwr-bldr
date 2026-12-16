import { Router } from "express";
import { z } from "zod";
import { estimateOneRepMax } from "../../lib/calc/oneRepMax";
import { notFound } from "../../middleware/errorHandler";
import { userId } from "../../middleware/requireAuth";
import {
  calcPreviewInput,
  createProgramInput,
  exerciseSearchQuery,
  oneRepMaxInput,
  saveProgramInput,
} from "./schema";
import * as service from "./service";

const programId = (value: unknown): string => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw notFound("Program not found.");
  return parsed.data;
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
  res.json(await service.searchExercises(query, limit));
});

programsRouter.get("/exercises/:id", async (req, res) => {
  res.json(await service.getExercise(req.params.id));
});
