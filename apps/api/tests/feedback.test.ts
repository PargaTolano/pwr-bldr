import type { ProgramContent } from "@pwr-bldr/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  close,
  feedback,
  getProgram,
  prisma,
  reset,
  save,
  savedProgram,
  seedExercises,
  setIds,
  shareProgram,
  users,
} from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

const firstSet = (program: ProgramContent) => program.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets[0]!;
const entries = (programId: string) =>
  prisma.programHistory.findMany({ where: { programId }, orderBy: { sequence: "asc" } });
type Snapshot = { weeks: { days: { blocks: { exercises: { sets: { status: string; notes: string; performed: Record<string, number> }[] }[] }[] }[] }[] };
const snapshotSet = (snapshot: unknown) =>
  (snapshot as Snapshot).weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets[0]!;

/** A coached copy whose Reps column is feedbackable, with agents for coach, trainee and a viewer. */
async function coached() {
  const { owner, ana, ben } = await users();
  const { program, ids } = await savedProgram(owner);
  program.weeks[0]!.days[0]!.blocks[0]!.columns.find((c) => c.clientId === ids.reps)!.feedbackable = true;
  await save(owner, program).expect(200);
  const res = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
  const copyId: string = res.body.coachedCopyId;
  await shareProgram(owner, copyId, "ben@example.com", "VIEW_COPY").expect(201);
  const copy = await getProgram(owner, copyId);
  const block = copy.weeks[0]!.days[0]!.blocks[0]!;
  const col = (name: string) => block.columns.find((c) => c.name === name)!.clientId;
  return { owner, ana, ben, copy, setId: firstSet(copy).id!, reps: col("Reps"), weight: col("Weight"), rpe: col("RPE") };
}

describe("feedback outside editing mode (FR-025 to FR-028)", () => {
  it("lets coach and trainee record status, and refuses viewers", async () => {
    const { owner, ana, ben, copy, setId } = await coached();
    const res = await feedback(ana, copy.id, setId, { version: copy.version, status: "COMPLETED" }).expect(200);
    expect(firstSet(res.body)).toMatchObject({ status: "COMPLETED" });
    await feedback(owner, copy.id, setId, { version: res.body.version, status: "ATTEMPTED" }).expect(200);
    await feedback(ben, copy.id, setId, { version: copy.version, status: "PENDING" }).expect(403);
  });

  it("refuses unknown sets and sets of other programs", async () => {
    const { owner, ana, copy } = await coached();
    const other = (await savedProgram(owner, "Other")).program;
    await feedback(ana, copy.id, setIds(other)[0]!, { version: 1, status: "COMPLETED" }).expect(404);
  });

  it("takes a failure reason only on attempted sets and keeps it when the status changes", async () => {
    const { ana, copy, setId } = await coached();
    const refused = await feedback(ana, copy.id, setId, { version: copy.version, failureReason: "hard" }).expect(400);
    expect(refused.body.fieldErrors.failureReason).toEqual(["A failure reason is only for attempted sets."]);
    await feedback(ana, copy.id, setId, { version: copy.version, status: "ATTEMPTED", failureReason: "x".repeat(501) }).expect(400);
    await feedback(ana, copy.id, setId, { version: copy.version, status: "ATTEMPTED", failureReason: "failed last rep" }).expect(200);
    const res = await feedback(ana, copy.id, setId, { version: copy.version, status: "COMPLETED" }).expect(200);
    expect(firstSet(res.body)).toMatchObject({ status: "COMPLETED", failureReason: "failed last rep", notes: "" });
  });

  it("takes set notes with any status, separate from the failure reason (004 FR-020, FR-027)", async () => {
    const { ana, copy, setId } = await coached();
    const noted = await feedback(ana, copy.id, setId, { version: copy.version, notes: "felt strong" }).expect(200);
    expect(firstSet(noted.body)).toMatchObject({ status: "PENDING", notes: "felt strong", failureReason: "" });
    await feedback(ana, copy.id, setId, { version: noted.body.version, notes: "x".repeat(501) }).expect(400);
    const done = await feedback(ana, copy.id, setId, { version: noted.body.version, status: "COMPLETED" }).expect(200);
    expect(firstSet(done.body)).toMatchObject({ status: "COMPLETED", notes: "felt strong" });
  });

  it("lets trainees record performed values in feedbackable columns only (R-04)", async () => {
    const { owner, ana, copy, setId, reps, weight, rpe } = await coached();
    await feedback(ana, copy.id, setId, { version: copy.version, performed: { [weight]: 90 } }).expect(403);
    const bad = await feedback(ana, copy.id, setId, { version: copy.version, performed: { [reps]: 2.5 } }).expect(400);
    expect(bad.body.fieldErrors[`performed.${reps}`]).toEqual(["Enter a whole number of 1 or more."]);
    const ok = await feedback(ana, copy.id, setId, { version: copy.version, performed: { [reps]: 4 } }).expect(200);
    expect(firstSet(ok.body).performed).toEqual({ [reps]: 4 });
    expect(firstSet(ok.body).values).toEqual(firstSet(copy).values);
    // The coach may record in any column; null clears.
    await feedback(owner, copy.id, setId, { version: ok.body.version, performed: { [rpe]: 8.5 } }).expect(200);
    const cleared = await feedback(ana, copy.id, setId, { version: ok.body.version, performed: { [reps]: null } }).expect(200);
    expect(firstSet(cleared.body).performed).toEqual({ [rpe]: 8.5 });
  });

  it("bumps version but not editVersion and appends one entry owned by the coach", async () => {
    const { ana, copy, setId } = await coached();
    const before = await entries(copy.id);
    const res = await feedback(ana, copy.id, setId, { version: copy.version, status: "COMPLETED" }).expect(200);
    expect(res.body.version).toBe(copy.version + 1);
    expect(res.body.editVersion).toBe(copy.editVersion);
    const after = await entries(copy.id);
    expect(after).toHaveLength(before.length + 1);
    const program = await prisma.program.findUniqueOrThrow({ where: { id: copy.id } });
    expect(after.at(-1)!.ownerId).toBe(program.ownerId);
    expect(snapshotSet(after.at(-1)!.snapshot).status).toBe("COMPLETED");
  });
});

describe("coach first, trainee second (R-18, FR-029)", () => {
  const cases = [
    { field: "status", coach: { status: "PENDING" }, trainee: { status: "ATTEMPTED" }, read: (s: ReturnType<typeof snapshotSet>) => s.status },
  ];

  for (const c of cases) {
    it(`keeps the trainee's ${c.field} when the coach overwrites it unseen`, async () => {
      const { owner, ana, copy, setId } = await coached();
      const seenByCoach = copy.version;
      await feedback(ana, copy.id, setId, { version: copy.version, ...c.trainee }).expect(200);
      const before = (await entries(copy.id)).length;
      const res = await feedback(owner, copy.id, setId, { version: seenByCoach, ...c.coach }).expect(200);
      const added = (await entries(copy.id)).slice(before);
      expect(added.map((e) => c.read(snapshotSet(e.snapshot)))).toEqual([
        Object.values(c.coach)[0],
        Object.values(c.trainee)[0],
      ]);
      expect(firstSet(res.body).status).toBe("ATTEMPTED");
    });
  }

  it("keeps the trainee's notes and performed values the same way", async () => {
    const { owner, ana, copy, setId, reps } = await coached();
    const seen = copy.version;
    await feedback(ana, copy.id, setId, { version: seen, status: "ATTEMPTED", notes: "trainee", performed: { [reps]: 2 } }).expect(200);
    const before = (await entries(copy.id)).length;
    const res = await feedback(owner, copy.id, setId, { version: seen, notes: "coach", performed: { [reps]: 5 } }).expect(200);
    const added = (await entries(copy.id)).slice(before).map((e) => snapshotSet(e.snapshot));
    expect(added.map((s) => [s.notes, s.performed[reps]])).toEqual([["coach", 5], ["trainee", 2]]);
    expect(firstSet(res.body)).toMatchObject({ notes: "trainee", performed: { [reps]: 2 } });
  });

  it("applies a stale trainee write after the coach's", async () => {
    const { owner, ana, copy, setId } = await coached();
    await feedback(owner, copy.id, setId, { version: copy.version, status: "COMPLETED" }).expect(200);
    const before = (await entries(copy.id)).length;
    const res = await feedback(ana, copy.id, setId, { version: copy.version, status: "ATTEMPTED" }).expect(200);
    expect((await entries(copy.id)).length).toBe(before + 1);
    expect(firstSet(res.body).status).toBe("ATTEMPTED");
  });

  it("lets the coach change a field the trainee did not touch", async () => {
    const { owner, ana, copy, setId } = await coached();
    await feedback(ana, copy.id, setId, { version: copy.version, status: "ATTEMPTED", notes: "n" }).expect(200);
    const before = (await entries(copy.id)).length;
    const second = copy.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets[1]!.id!;
    await feedback(owner, copy.id, second, { version: copy.version, status: "COMPLETED" }).expect(200);
    expect((await entries(copy.id)).length).toBe(before + 1);
  });
});

describe("set notes and failure reason roles (004 FR-021, R-18)", () => {
  it("refuses set notes from a viewer and accepts them from the coach", async () => {
    const { owner, ben, copy, setId } = await coached();
    await feedback(ben, copy.id, setId, { version: copy.version, notes: "viewer" }).expect(403);
    const res = await feedback(owner, copy.id, setId, { version: copy.version, notes: "coach" }).expect(200);
    expect(firstSet(res.body)).toMatchObject({ notes: "coach" });
  });

  it("keeps the trainee's failure reason when the coach overwrites it unseen", async () => {
    const { owner, ana, copy, setId } = await coached();
    const seen = copy.version;
    await feedback(ana, copy.id, setId, { version: seen, status: "ATTEMPTED", failureReason: "trainee" }).expect(200);
    const before = (await entries(copy.id)).length;
    const res = await feedback(owner, copy.id, setId, { version: seen, status: "ATTEMPTED", failureReason: "coach" }).expect(200);
    const added = (await entries(copy.id)).slice(before).map((e) => (e.snapshot as unknown as { weeks: { days: { blocks: { exercises: { sets: { failureReason: string }[] }[] }[] }[] }[] }).weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets[0]!.failureReason);
    expect(added).toEqual(["coach", "trainee"]);
    expect(firstSet(res.body)).toMatchObject({ failureReason: "trainee" });
  });
});
