import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  type Agent, JSON_TYPE, close, createProgram, feedback, getProgram, historyIsValid, prisma, publish, reset, save, savedProgram, seedExercises,
  setIds, shareProgram, SQUAT, users,
} from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

describe("copy to my programs (FR-006)", () => {
  it("lets anyone copy a public program, and refuses trainees", async () => {
    const { owner, ana, ben } = await users();
    const { program } = await savedProgram(owner);
    await shareProgram(owner, program.id, "ben@example.com", "VIEW_COPY").expect(201);
    const coached = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    await ana.post(`/api/programs/${coached.body.coachedCopyId}/copy`).set(JSON_TYPE).expect(403);
    await owner.post(`/api/programs/${program.id}/copy`).set(JSON_TYPE).expect(201);
    await publish(owner, program.id);

    const res = await ben.post(`/api/programs/${program.id}/copy`).set(JSON_TYPE).expect(201);
    const copy = await getProgram(ben, res.body.id);
    expect(copy.access.role).toBe("OWNER");
    expect(copy.name).toBe(`${program.name} (copy)`);
    for (const set of copy.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets) {
      expect(set.status).toBe("PENDING");
    }
    const benId = (await prisma.user.findUniqueOrThrow({ where: { email: "ben@example.com" } })).id;
    const history = await prisma.programHistory.findMany({ where: { programId: res.body.id } });
    expect(history.map((h) => h.ownerId)).toEqual([benId]);
  });

  it("copies a program without weeks more than once (009 FR-013a)", async () => {
    const { owner, ana } = await users();
    const { id } = await createProgram(owner, "Empty");
    await publish(owner, id);
    for (const agent of [ana, ana, owner, owner]) {
      const copy = (await copyOf(agent, id).expect(201)).body.id;
      expect(await historyIsValid(agent, copy)).toBe(true);
    }
  });

  it("names a copy of a 100-character program within the limit", async () => {
    const { owner, ben } = await users();
    const { program } = await savedProgram(owner, "a".repeat(100));
    await publish(owner, program.id);
    const res = await ben.post(`/api/programs/${program.id}/copy`).set(JSON_TYPE).expect(201);
    const copy = await getProgram(ben, res.body.id);
    expect(copy.name).toBe(`${"a".repeat(93)} (copy)`);
  });

  it("keeps the source name on a coached copy made by a trainee share", async () => {
    const { owner, ana } = await users();
    const { program } = await savedProgram(owner);
    const coached = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    const copy = await getProgram(ana, coached.body.coachedCopyId);
    expect(copy.name).toBe(program.name);
  });
});

const copyOf = (agent: Agent, id: string) => agent.post(`/api/programs/${id}/copy`).set(JSON_TYPE);
const stored = (id: string) => prisma.program.findUniqueOrThrow({ where: { id } });
const copiesOf = (id: string) => prisma.program.count({ where: { copiedFromId: id, copiedByOther: true } });

/** A program with a description, tags, a 1RM, a computed weight, a typed weight and results. */
async function trained(owner: Agent) {
  const { program, ids } = await savedProgram(owner);
  const [first] = program.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets;
  first!.values = { [ids.reps]: { value: 5 }, [ids.pct]: { value: 75, source: "manual" } };
  const saved = (
    await save(owner, {
      ...program,
      description: "Three lifts",
      tags: ["Strength", "Full body"],
      oneRepMaxes: [{ exerciseId: SQUAT, value: 200 }],
    }).expect(200)
  ).body;
  await feedback(owner, saved.id, setIds(saved)[0]!, {
    version: saved.version, status: "COMPLETED", notes: "mine", performed: { [ids.reps]: 5 },
  }).expect(200);
  return { id: saved.id as string, ids };
}

describe("copying rules (R-06, 009 research R4)", () => {
  it("lets only the owner copy a private program", async () => {
    const { owner, ana, ben } = await users();
    const { program } = await savedProgram(owner);
    await shareProgram(owner, program.id, "ana@example.com", "FULL").expect(201);
    await shareProgram(owner, program.id, "ben@example.com", "VIEW_COPY").expect(201);
    for (const agent of [ana, ben]) {
      const res = await copyOf(agent, program.id).expect(403);
      expect(res.body.message).toBe("Copying is off for this program.");
    }
    await copyOf(owner, program.id).expect(201);
  });

  it("gives another user the plan, as a private program of their own", async () => {
    const { owner, ben } = await users();
    const { id, ids } = await trained(owner);
    await publish(owner, id);

    const copy = await getProgram(ben, (await copyOf(ben, id).expect(201)).body.id);
    expect(copy).toMatchObject({ visibility: "PRIVATE", description: "Three lifts", tags: ["Strength", "Full body"] });
    expect(copy.oneRepMaxes).toMatchObject([{ exerciseId: SQUAT, value: null, sourceWeight: null, sourceReps: null }]);
    const block = copy.weeks[0]!.days[0]!.blocks[0]!;
    const column = (type: string) => block.columns.find((c) => c.type === type)!.clientId;
    const [first, second] = block.exercises[0]!.sets;
    expect(first!.values[column("WEIGHT")]).toMatchObject({ value: null, source: "computed", missingOneRepMax: true });
    expect(first!.values[column("PERCENTAGE")]).toMatchObject({ value: 75 });
    expect(second!.values[column("WEIGHT")]).toMatchObject({ value: 110 });
    for (const set of [first!, second!]) expect(set).toMatchObject({ status: "PENDING", notes: "", performed: {} });
    expect((await stored(copy.id)).copiedByOther).toBe(true);
    expect(await copiesOf(id)).toBe(1);
    expect(ids).toBeDefined();
  });

  it("keeps 1RMs in the owner's own copy, which does not count", async () => {
    const { owner } = await users();
    const { id } = await trained(owner);
    const copy = await getProgram(owner, (await copyOf(owner, id).expect(201)).body.id);
    expect(copy.oneRepMaxes).toMatchObject([{ value: 200 }]);
    expect(copy).toMatchObject({ description: "Three lifts", tags: ["Strength", "Full body"] });
    expect(await copiesOf(id)).toBe(0);
  });

  it("keeps 1RMs in a coached copy, which does not count", async () => {
    const { owner } = await users();
    const { id } = await trained(owner);
    const share = (await shareProgram(owner, id, "ana@example.com", "TRAINEE").expect(201)).body;
    const coached = await getProgram(owner, share.coachedCopyId);
    expect(coached.oneRepMaxes).toMatchObject([{ value: 200 }]);
    expect(coached.tags).toEqual(["Strength", "Full body"]);
    expect(await copiesOf(id)).toBe(0);
  });
});
