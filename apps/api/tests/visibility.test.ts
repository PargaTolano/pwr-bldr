import { randomUUID } from "node:crypto";
import type { ProgramContent } from "@pwr-bldr/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  type Agent, close, createProgram, feedback, getProgram, prisma, reset, savedProgram, save,
  seedExercises, setIds, shareProgram, SQUAT, users,
} from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

const put = (agent: Agent, program: ProgramContent, visibility?: "PUBLIC" | "PRIVATE", baseVersion = program.editVersion) =>
  agent.put(`/api/programs/${program.id}/content`).send({ baseVersion, program, ...(visibility && { visibility }) });

const publish = async (agent: Agent, program: ProgramContent) =>
  (await put(agent, program, "PUBLIC").expect(200)).body as ProgramContent;

/** A program with a 1RM, a percentage (so weight is computed), a result and notes. */
async function trained(owner: Agent) {
  const { program, ids } = await savedProgram(owner);
  const block = program.weeks[0]!.days[0]!.blocks[0]!;
  const set = block.exercises[0]!.sets[0]!;
  set.values = { [ids.reps]: { value: 5 }, [ids.pct]: { value: 75, source: "manual" } };
  program.oneRepMaxes = [{ exerciseId: SQUAT, value: 191.25 }];
  const saved = (await save(owner, program).expect(200)).body as ProgramContent;
  await feedback(owner, saved.id, setIds(saved)[0]!, {
    version: saved.version, status: "ATTEMPTED", notes: "secret note", failureReason: "secret reason",
    performed: { [ids.reps]: 3, [ids.weight]: 137.5 },
  }).expect(200);
  return { program: await getProgram(owner, saved.id), ids };
}

describe("publishing (FR-001 to FR-009)", () => {
  it("starts private, and the owner publishes and unpublishes, each recorded in history", async () => {
    const { owner } = await users();
    const created = await createProgram(owner);
    expect(created.visibility).toBe("PRIVATE");
    expect(created.access.canCopy).toBe(true);
    const entries = () => prisma.programHistory.count({ where: { programId: created.id } });

    const published = await publish(owner, created);
    expect(published.visibility).toBe("PUBLIC");
    expect(await entries()).toBe(2);
    expect((await owner.get("/api/programs").expect(200)).body[0].visibility).toBe("PUBLIC");

    const back = (await put(owner, published, "PRIVATE").expect(200)).body;
    expect(back.visibility).toBe("PRIVATE");
    expect(await entries()).toBe(3);
    expect((await prisma.program.findUniqueOrThrow({ where: { id: created.id } })).planHash).toBeNull();
  });

  it("keeps visibility when a save does not send it", async () => {
    const { owner } = await users();
    const published = await publish(owner, await createProgram(owner));
    const again = (await put(owner, { ...published, name: "Renamed" }).expect(200)).body;
    expect(again.visibility).toBe("PUBLIC");
  });

  it("shows a visitor the plan and nothing else", async () => {
    const { owner, ben } = await users();
    const { program } = await trained(owner);
    await publish(owner, program);

    const seen = await getProgram(ben, program.id);
    expect(seen.access).toEqual({ role: "VISITOR", coach: null, trainee: null, canCopy: true });
    const text = JSON.stringify(seen);
    for (const hidden of ["secret note", "secret reason", "191.25", "137.5", "143.4375", "ATTEMPTED"]) {
      expect(text).not.toContain(hidden);
    }
    expect(seen.oneRepMaxes[0]).toMatchObject({ exerciseId: SQUAT, value: null });
    expect(seen.updatedAt).toBe(seen.createdAt);
    expect(seen.version).toBe(seen.editVersion);
  });

  it("refuses every other route to a visitor", async () => {
    const { owner, ben } = await users();
    const published = await publish(owner, (await savedProgram(owner)).program);
    const id = published.id;
    await put(ben, published).expect(403);
    await feedback(ben, id, setIds(published)[0]!, { version: published.version, status: "COMPLETED" }).expect(403);
    await shareProgram(ben, id, "ana@example.com", "FULL").expect(403);
    await ben.get(`/api/programs/${id}/shares`).expect(403);
    await ben.get(`/api/programs/${id}/history`).expect(403);
    await ben.delete(`/api/programs/${id}`).set("Content-Type", "application/json").expect(403);
    expect((await ben.get("/api/programs").expect(200)).body).toEqual([]);
    expect((await ben.get("/api/progress/exercises").expect(200)).body.exercises).toEqual([]);
  });

  it("gives a stranger the same 404 for a private and an unknown program", async () => {
    const { owner, ben } = await users();
    const program = await createProgram(owner);
    const hidden = await ben.get(`/api/programs/${program.id}`).expect(404);
    const unknown = await ben.get(`/api/programs/${randomUUID()}`).expect(404);
    expect(hidden.body).toEqual(unknown.body);
  });

  it("lets only the owner send visibility", async () => {
    const { owner, ana } = await users();
    const program = await createProgram(owner);
    await shareProgram(owner, program.id, "ana@example.com", "FULL").expect(201);
    const theirs = await getProgram(ana, program.id);
    await put(ana, theirs, "PUBLIC").expect(403);
    await put(ana, theirs, "PRIVATE").expect(403);
    await put(ana, theirs).expect(200);
  });

  it("refuses a coached copy while coaching is active", async () => {
    const { owner, ana } = await users();
    const source = (await savedProgram(owner)).program;
    const share = (await shareProgram(owner, source.id, "ana@example.com", "TRAINEE").expect(201)).body;
    const copy = await getProgram(owner, share.coachedCopyId);
    const res = await put(owner, copy, "PUBLIC").expect(409);
    expect(res.body).toMatchObject({ code: "COACHING_ACTIVE", message: "End coaching before making this program public." });
    expect((await getProgram(ana, copy.id)).visibility).toBe("PRIVATE");
  });
});

describe("identical public programs (R-17)", () => {
  const refused = { code: "ALREADY_PUBLISHED", message: "You already published this exact program." };

  /** Two programs of one owner with the same plan. */
  async function twins(owner: Agent) {
    const first = await createProgram(owner, "Twin");
    const second = await createProgram(owner, "Other");
    const same = (await save(owner, { ...second, name: "Twin" }).expect(200)).body as ProgramContent;
    return [first, same] as const;
  }

  it("refuses publishing one, and editing into one", async () => {
    const { owner } = await users();
    const [first, second] = await twins(owner);
    await publish(owner, first);
    expect((await put(owner, second, "PUBLIC").expect(409)).body).toMatchObject(refused);
    expect((await getProgram(owner, second.id)).visibility).toBe("PRIVATE");

    const different = await publish(owner, (await save(owner, { ...second, name: "Else" }).expect(200)).body);
    expect((await put(owner, { ...different, name: "Twin" }).expect(409)).body).toMatchObject(refused);
  });

  it("refuses one of two simultaneous saves", async () => {
    const { owner } = await users();
    const [first, second] = await twins(owner);
    const results = await Promise.all([put(owner, first, "PUBLIC"), put(owner, second, "PUBLIC")]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it("is allowed when the other one is private or deleted", async () => {
    const { owner } = await users();
    const [first, second] = await twins(owner);
    const published = await publish(owner, first);
    await put(owner, published, "PRIVATE").expect(200);
    const other = await publish(owner, second);
    await owner.delete(`/api/programs/${other.id}`).set("Content-Type", "application/json").expect(204);
    await publish(owner, await getProgram(owner, first.id));
  });
});
