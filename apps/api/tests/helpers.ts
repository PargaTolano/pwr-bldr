import { randomUUID } from "node:crypto";
import type { Block, ProgramContent } from "@pwr-bldr/shared";
import request from "supertest";
import { createApp } from "../src/app";
import { prisma } from "../src/db";
import { limits } from "../src/lib/security/limits";
import { auth } from "../src/lib/supabase/client";
import { ensureUser } from "../src/modules/users/service";

export { prisma };

export const app = createApp();

export async function close() {
  await prisma.$disconnect();
}

/** Empties our tables, Auth's users and the text table, and forgets every limit. */
export async function reset() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "User", "Program", "Week", "Day", "Block", "Column", "BlockExercise", "ExerciseSet", "Exercise", "ProgramOneRepMax", "ProgramHistory", "ProgramShare", "ProgramTag", "ProgramRating", "CoachReview", "CoachingRequest", "TwoFactorRemoval" CASCADE',
  );
  for (;;) {
    const users = await auth.listUsers();
    if (!users.length) break;
    await Promise.all(users.map((user) => auth.deleteUser(user.id)));
  }
  await prisma.$executeRawUnsafe("TRUNCATE testing.sms");
  await fetch(`${MAIL}/api/v1/messages`, { method: "DELETE" });
  limits.reset();
}

const MAIL = process.env.MAIL_URL ?? "http://mail:8025";

/** The token of the newest link to `path` sent to `to`, waiting up to 10 s for it. */
export async function mailedToken(to: string, path = "/confirm-email"): Promise<string> {
  const until = Date.now() + 10_000;
  for (;;) {
    const found = (await inbox(to)).map((text) => text.match(new RegExp(`${path}\\?token=([A-Za-z0-9_.-]+)`))).find(Boolean);
    if (found) return found[1]!;
    if (Date.now() > until) throw new Error(`no ${path} email for ${to}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/** The texts of the emails to `to`, newest first. */
export async function inbox(to: string): Promise<string[]> {
  const search = (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json()) as {
    messages: { ID: string }[];
  };
  return Promise.all(
    (search.messages ?? []).map(async ({ ID }) =>
      ((await (await fetch(`${MAIL}/api/v1/message/${ID}`)).json()) as { Text: string }).Text,
    ),
  );
}

export const JSON_TYPE = { "Content-Type": "application/json" };

export const PASSWORD = "test-password-123";

/** A confirmed account in Auth with our row, without logging in. */
export async function createAccount(email = "a@example.com", password = PASSWORD) {
  const authUser = await auth.createUser({ email, password, email_confirm: true });
  return (await ensureUser(authUser))!;
}

export async function logIn(email = "a@example.com", password = PASSWORD) {
  const agent = request.agent(app);
  await agent.post("/api/auth/login").send({ email, password }).expect(200);
  return agent;
}

export async function loggedIn(email = "a@example.com") {
  await createAccount(email);
  return logIn(email);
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

export function save(
  agent: Agent,
  program: ProgramContent,
  baseVersion = program.editVersion,
  extra: { version?: number; feedbackChanges?: string[] } = {},
) {
  return agent.put(`/api/programs/${program.id}/content`).send({ baseVersion, program, ...extra });
}

export async function getProgram(agent: Agent, id: string) {
  return (await agent.get(`/api/programs/${id}`).expect(200)).body as ProgramContent;
}

/** Whether the program's history passes its check (R-08). */
export async function historyIsValid(agent: Agent, id: string): Promise<boolean> {
  return (await agent.get(`/api/programs/${id}/history/verify`).expect(200)).body.valid;
}

/** Makes a program public as its owner. */
export async function publish(agent: Agent, id: string) {
  const program = await getProgram(agent, id);
  const res = await agent
    .put(`/api/programs/${id}/content`)
    .send({ baseVersion: program.editVersion, program, visibility: "PUBLIC" })
    .expect(200);
  return res.body as ProgramContent;
}

export function shareProgram(
  agent: Agent,
  programId: string,
  email: string,
  level: "FULL" | "VIEW_COPY" | "TRAINEE",
) {
  return agent.post(`/api/programs/${programId}/shares`).send({ email, level });
}

export function feedback(
  agent: Agent,
  programId: string,
  setId: string,
  body: { version: number; status?: string; failureReason?: string; notes?: string; performed?: Record<string, number | null> },
) {
  return agent.patch(`/api/programs/${programId}/sets/${setId}/feedback`).send(body);
}

/** Logged-in agents for an owner and two other users. */
export async function users() {
  const owner = await loggedIn("owner@example.com");
  const ana = await loggedIn("ana@example.com");
  const ben = await loggedIn("ben@example.com");
  return { owner, ana, ben };
}

/** The ids of every set of a program, in order. */
export const setIds = (program: ProgramContent) =>
  program.weeks.flatMap((w) =>
    w.days.flatMap((d) => d.blocks.flatMap((b) => b.exercises.flatMap((e) => e.sets.map((s) => s.id!)))),
  );

/** A block with every column type, so weight and percentage are linked. */
export function fullBlock() {
  const ids = {
    reps: randomUUID(), pct: randomUUID(), weight: randomUUID(), rpe: randomUUID(), rir: randomUUID(),
  };
  const block: Block = {
    title: "Main lift",
    notes: "Brace hard",
    columns: [
      { clientId: ids.reps, name: "Reps", type: "REPS" },
      { clientId: ids.weight, name: "Weight", type: "WEIGHT" },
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

/** A saved program with one block (every column type) and a squat with two sets. */
export async function savedProgram(agent: Agent, name = "Block A") {
  const program = await createProgram(agent, name);
  const { ids, block } = fullBlock();
  block.exercises = [
    {
      id: randomUUID(),
      exerciseId: SQUAT,
      sets: [
        { id: randomUUID(), values: { [ids.reps]: { value: 5 }, [ids.weight]: { value: 100, source: "manual" } } },
        { id: randomUUID(), values: { [ids.reps]: { value: 3 }, [ids.weight]: { value: 110, source: "manual" } } },
      ],
    },
  ];
  const res = await save(agent, withBlock(program, block)).expect(200);
  return { program: res.body as ProgramContent, ids };
}
