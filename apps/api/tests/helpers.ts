import { randomUUID } from "node:crypto";
import type { Block, ProgramContent } from "@pwr-bldr/shared";
import request from "supertest";
import { createApp } from "../src/app";
import { prisma } from "../src/db";

export { prisma };

export const app = createApp();

export async function close() {
  await app.locals.close();
  await prisma.$disconnect();
}

export async function reset() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "User", "Program", "Week", "Day", "Block", "Column", "BlockExercise", "ExerciseSet", "Exercise", "ProgramOneRepMax", "ProgramHistory", "session" CASCADE',
  );
}

export const JSON_TYPE = { "Content-Type": "application/json" };

export async function loggedIn(email = "a@example.com") {
  const agent = request.agent(app);
  await agent.post("/api/auth/register").send({ email, password: "password123" }).expect(201);
  return agent;
}

export const SQUAT = "00000000-0000-4000-8000-0000000000a1";
export const BENCH = "00000000-0000-4000-8000-0000000000a2";
export const PLANK = "00000000-0000-4000-8000-0000000000a3";

export async function seedExercises() {
  const base = { instructions: ["Step one"], primaryMuscles: [], secondaryMuscles: [] };
  await prisma.exercise.createMany({
    data: [
      { ...base, id: SQUAT, slug: "Barbell_Squat", name: "Barbell Squat", equipment: "barbell", images: ["Barbell_Squat/0.jpg"] },
      { ...base, id: BENCH, slug: "Bench_Press", name: "Bench Press", equipment: "barbell", images: [] },
      { ...base, id: PLANK, slug: "Plank", name: "Plank", equipment: "body only", images: [] },
    ],
  });
}

export type Agent = Awaited<ReturnType<typeof loggedIn>>;

export async function createProgram(agent: Agent, name = "Strength", unitSystem = "METRIC") {
  const res = await agent.post("/api/programs").send({ name, unitSystem }).expect(201);
  return res.body as ProgramContent;
}

export function save(agent: Agent, program: ProgramContent, baseVersion = program.version) {
  return agent.put(`/api/programs/${program.id}/content`).send({ baseVersion, program });
}

/** A block with every column type and the weight bound to the percentage. */
export function fullBlock() {
  const ids = {
    reps: randomUUID(), pct: randomUUID(), weight: randomUUID(), rpe: randomUUID(), rir: randomUUID(),
  };
  const block: Block = {
    title: "Main lift",
    notes: "Brace hard",
    columns: [
      { clientId: ids.reps, name: "Reps", type: "REPS" },
      { clientId: ids.weight, name: "Weight", type: "WEIGHT", boundPercentageColumnClientId: ids.pct },
      { clientId: ids.pct, name: "%1RM", type: "PERCENTAGE" },
      { clientId: ids.rpe, name: "RPE", type: "RPE" },
      { clientId: ids.rir, name: "RIR", type: "RIR" },
    ],
    exercises: [],
  };
  return { ids, block };
}

export const withBlock = (program: ProgramContent, block: Block): ProgramContent => ({
  ...program,
  weeks: [{ days: [{ type: "TRAINING", blocks: [block] }, { type: "REST", blocks: [] }] }],
});
