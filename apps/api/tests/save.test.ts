import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { ProgramContent } from "@pwr-bldr/shared";
import {
  close,
  createProgram,
  feedback,
  fullBlock,
  getProgram,
  loggedIn,
  PLANK,
  prisma,
  publish,
  reset,
  save,
  savedProgram,
  seedExercises,
  shareProgram,
  SQUAT,
  users,
} from "./helpers";

beforeEach(reset);
afterAll(close);

const weeks = [
  {
    days: [
      { type: "TRAINING" as const, blocks: [
        { title: "A", notes: "n", columns: [{ clientId: "00000000-0000-4000-8000-000000000001", name: "Reps", type: "REPS" as const }], exercises: [] },
      ] },
      { type: "REST" as const, blocks: [] },
    ],
  },
  { days: [] },
];

describe("save", () => {
  it("persists the tree in order with one history entry", async () => {
    const agent = await loggedIn();
    const program = await createProgram(agent);
    const res = await save(agent, { ...program, weeks }).expect(200);
    expect(res.body.version).toBe(2);
    expect(res.body.updatedAt > program.updatedAt).toBe(true);
    expect(res.body.weeks).toHaveLength(2);
    expect(res.body.weeks[0].days.map((d: { type: string }) => d.type)).toEqual(["TRAINING", "REST"]);
    expect(await prisma.programHistory.count()).toBe(2);
    // Saving the returned content again keeps ids stable.
    const again = await save(agent, res.body).expect(200);
    expect(again.body.weeks[0].id).toBe(res.body.weeks[0].id);
  });

  it("keeps a new order of weeks, days, blocks, exercises and sets", async () => {
    await seedExercises();
    const agent = await loggedIn();
    const { ids, block } = fullBlock();
    const set = (reps: number) => ({ id: randomUUID(), values: { [ids.reps]: { value: reps } } });
    block.exercises = [
      { id: randomUUID(), exerciseId: SQUAT, sets: [set(1), set(2)] },
      { id: randomUUID(), exerciseId: PLANK, sets: [] },
    ];
    const second = { title: "Second", notes: "", columns: [], exercises: [] };
    const program = await createProgram(agent);
    const first = await save(agent, {
      ...program,
      weeks: [
        { days: [{ type: "TRAINING", blocks: [block, second] }, { type: "REST", blocks: [] }] },
        { days: [] },
      ],
    }).expect(200);

    const next = structuredClone(first.body);
    next.weeks.reverse();
    const week = next.weeks[1];
    week.days.reverse();
    week.days[1].blocks.reverse();
    const main = week.days[1].blocks[1];
    main.exercises[0].sets.reverse();
    main.exercises.reverse();

    const res = await save(agent, next).expect(200);
    expect(res.body.weeks).toEqual(next.weeks);
    expect((await agent.get(`/api/programs/${program.id}`)).body.weeks).toEqual(next.weeks);
    expect(await prisma.programHistory.count()).toBe(3);
  });

  it("changes nothing on a stale, invalid or foreign save", async () => {
    const agent = await loggedIn();
    const program = await createProgram(agent);
    await save(agent, { ...program, weeks }).expect(200);
    await save(agent, { ...program, weeks: [] }, 1).expect(409);
    const bad = await save(agent, { ...program, name: "" }, 2).expect(400);
    expect(bad.body.fieldErrors["program.name"]).toBeDefined();
    await save(agent, { ...program, unitSystem: "IMPERIAL" }, 2).expect(400);
    await save(await loggedIn("b@example.com"), program, 2).expect(404);
    expect((await agent.get(`/api/programs/${program.id}`)).body.weeks).toHaveLength(2);
    expect(await prisma.programHistory.count()).toBe(2);
  });

  it("verifies the history chain and detects tampering", async () => {
    const agent = await loggedIn();
    const program = await createProgram(agent);
    await save(agent, { ...program, weeks }).expect(200);
    const url = `/api/programs/${program.id}/history/verify`;
    expect((await agent.get(url)).body).toEqual({ valid: true, entries: 2 });
    await prisma.programHistory.updateMany({ where: { sequence: 1 }, data: { snapshot: {} } });
    expect((await agent.get(url)).body).toMatchObject({ valid: false, firstInvalidSequence: 1 });
    const list = await agent.get(`/api/programs/${program.id}/history`).expect(200);
    expect(list.body.map((e: { sequence: number }) => e.sequence)).toEqual([2, 1]);
  });
});

describe("linked weight and percentage", () => {
  const setup = async () => {
    await seedExercises();
    const agent = await loggedIn();
    const { ids, block } = fullBlock();
    const program = await createProgram(agent);
    const prepare = (values: Record<string, unknown>, max = 100) => {
      block.exercises = [{ id: randomUUID(), exerciseId: SQUAT, sets: [{ id: randomUUID(), values: values as never }] }];
      return {
        ...program,
        oneRepMaxes: [{ exerciseId: SQUAT, value: max }],
        weeks: [{ days: [{ type: "TRAINING" as const, blocks: [block] }] }],
      };
    };
    return { agent, ids, prepare };
  };
  const setOf = (body: any) => body.weeks[0].days[0].blocks[0].exercises[0].sets[0].values;

  it("keeps a typed weight and recalculates the percentage", async () => {
    const { agent, ids, prepare } = await setup();
    const first = await save(agent, prepare({ [ids.weight]: { value: 85, source: "manual" } })).expect(200);
    expect(setOf(first.body)[ids.pct]).toEqual({ value: 85, source: "computed" });

    const next = { ...first.body, oneRepMaxes: [{ exerciseId: SQUAT, value: 110 }] };
    const second = await save(agent, next, first.body.version).expect(200);
    expect(setOf(second.body)[ids.weight]).toEqual({ value: 85, source: "manual" });
    expect(setOf(second.body)[ids.pct]).toEqual({ value: 77.3, source: "computed" });
  });

  it("keeps the percentage when both were typed", async () => {
    const { agent, ids, prepare } = await setup();
    const res = await save(agent, prepare({
      [ids.pct]: { value: 80, source: "manual" },
      [ids.weight]: { value: 90, source: "manual" },
    })).expect(200);
    expect(setOf(res.body)[ids.weight]).toEqual({ value: 80, source: "computed" });
  });

  it("replaces a wrong computed value", async () => {
    const { agent, ids, prepare } = await setup();
    const res = await save(agent, prepare({
      [ids.pct]: { value: 80, source: "manual" },
      [ids.weight]: { value: 999, source: "computed" },
    })).expect(200);
    expect(setOf(res.body)[ids.weight]).toEqual({ value: 80, source: "computed" });
  });

  it("keeps both typed values until a 1RM exists", async () => {
    const { agent, ids, prepare } = await setup();
    const program = prepare({ [ids.pct]: { value: 80 }, [ids.weight]: { value: 90, source: "manual" } });
    const res = await save(agent, { ...program, oneRepMaxes: [] }).expect(200);
    expect(setOf(res.body)[ids.weight]).toEqual({ value: 90, source: "manual" });
    expect(setOf(res.body)[ids.pct]).toEqual({ value: 80, source: "manual" });
  });

  it("leaves a typed weight alone without a percentage column", async () => {
    const { agent, ids, prepare } = await setup();
    const program = prepare({ [ids.weight]: { value: 90, source: "manual" } });
    const block = program.weeks[0]!.days[0]!.blocks[0]!;
    block.columns = block.columns.filter((c) => c.type !== "PERCENTAGE");
    const res = await save(agent, program).expect(200);
    expect(setOf(res.body)).toEqual({ [ids.weight]: { value: 90, source: "manual" } });
  });

  it("previews in both directions", async () => {
    const agent = await loggedIn();
    const res = await agent.post("/api/calc/preview").send({
      unitSystem: "METRIC",
      oneRepMaxes: [{ exerciseId: SQUAT, value: 100 }],
      rows: [
        { key: "w", exerciseId: SQUAT, anchor: "weight", weight: 85, rpeMode: "none" },
        { key: "p", exerciseId: SQUAT, anchor: "percentage", percentage: 70, rpeMode: "none" },
      ],
    }).expect(200);
    expect(res.body.results).toEqual([{ key: "w", percentage: 85 }, { key: "p", weight: 70 }]);
  });
});

describe("saving a draft while feedback arrives (FR-029a, FR-029b)", () => {
  const sets = (program: ProgramContent) => program.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets;
  const key = (setId: string, field: string) => `${setId}:${field}`;

  async function coached() {
    await seedExercises();
    const { owner, ana } = await users();
    const { program } = await savedProgram(owner);
    const res = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    const draft = await getProgram(owner, res.body.coachedCopyId);
    return { owner, ana, draft };
  }

  it("saves and keeps feedback recorded during the draft", async () => {
    const { owner, ana, draft } = await coached();
    const [a, b] = sets(draft);
    await feedback(ana, draft.id, b!.id!, { version: draft.version, status: "COMPLETED" }).expect(200);
    a!.values = { ...a!.values };
    draft.name = "Edited";
    const res = await save(owner, draft, draft.editVersion, { version: draft.version, feedbackChanges: [] }).expect(200);
    expect(res.body.name).toBe("Edited");
    expect(sets(res.body)[1]!.status).toBe("COMPLETED");
  });

  it("records the coach's change then the trainee's on the same field (R-18)", async () => {
    const { owner, ana, draft } = await coached();
    const setId = sets(draft)[0]!.id!;
    await feedback(ana, draft.id, setId, { version: draft.version, status: "ATTEMPTED" }).expect(200);
    const before = await prisma.programHistory.count({ where: { programId: draft.id } });
    sets(draft)[0]!.status = "COMPLETED";
    const res = await save(owner, draft, draft.editVersion, {
      version: draft.version,
      feedbackChanges: [key(setId, "status")],
    }).expect(200);
    const added = await prisma.programHistory.findMany({
      where: { programId: draft.id, sequence: { gt: before } },
      orderBy: { sequence: "asc" },
    });
    const status = (e: { snapshot: unknown }) =>
      (e.snapshot as { weeks: { days: { blocks: { exercises: { sets: { status: string }[] }[] }[] }[] }[] })
        .weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets[0]!.status;
    expect(added.map(status)).toEqual(["COMPLETED", "ATTEMPTED"]);
    expect(sets(res.body)[0]!.status).toBe("ATTEMPTED");
  });

  it("drops feedback with a deleted set, keeping it in history", async () => {
    const { owner, ana, draft } = await coached();
    const removed = sets(draft)[1]!.id!;
    await feedback(ana, draft.id, removed, { version: draft.version, status: "COMPLETED" }).expect(200);
    draft.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets.pop();
    const res = await save(owner, draft, draft.editVersion, { version: draft.version, feedbackChanges: [] }).expect(200);
    expect(sets(res.body)).toHaveLength(1);
    const last = await prisma.programHistory.findMany({ where: { programId: draft.id }, orderBy: { sequence: "asc" } });
    expect(JSON.stringify(last.at(-2)!.snapshot)).toContain("COMPLETED");
  });

  it("still conflicts on any other change since the draft started", async () => {
    const { owner, draft } = await coached();
    await save(owner, { ...draft, name: "Other tab" }).expect(200);
    await save(owner, { ...draft, name: "Stale" }).expect(409);
  });

  it("records feedbackable flags in history (FR-008a)", async () => {
    const { owner, draft } = await coached();
    draft.weeks[0]!.days[0]!.blocks[0]!.columns[0]!.feedbackable = true;
    const res = await save(owner, draft).expect(200);
    expect(res.body.weeks[0].days[0].blocks[0].columns[0].feedbackable).toBe(true);
    const last = await prisma.programHistory.findFirst({ where: { programId: draft.id }, orderBy: { sequence: "desc" } });
    expect(JSON.stringify(last!.snapshot)).toContain('"feedbackable":true');
  });
});

describe("saving duplicates (FR-020)", () => {
  it("stores a duplicated week with new ids in one entry, leaving the original", async () => {
    await seedExercises();
    const agent = await loggedIn();
    const { program } = await savedProgram(agent);
    const original = program.weeks[0]!;
    const clone = JSON.parse(JSON.stringify(original)) as typeof original;
    clone.id = randomUUID();
    for (const day of clone.days) {
      day.id = randomUUID();
      for (const block of day.blocks) {
        block.id = randomUUID();
        const ids = new Map(block.columns.map((c) => [c.clientId, randomUUID()]));
        block.columns = block.columns.map((c) => ({ clientId: ids.get(c.clientId)!, name: c.name, type: c.type }));
        for (const entry of block.exercises) {
          entry.id = randomUUID();
          entry.sets = entry.sets.map((set) => ({
            id: randomUUID(),
            values: Object.fromEntries(Object.entries(set.values).map(([k, v]) => [ids.get(k)!, v])),
          }));
        }
      }
    }
    const before = await prisma.programHistory.count();
    const res = await save(agent, { ...program, weeks: [original, clone] }).expect(200);
    expect(await prisma.programHistory.count()).toBe(before + 1);
    expect(res.body.weeks).toHaveLength(2);
    expect(res.body.weeks[0]).toEqual(original);
    expect(res.body.weeks[1].id).toBe(clone.id);
  });
});

describe("metric columns (004 US1)", () => {
  beforeEach(seedExercises);

  /** A block with Time, Distance and Power columns and one set holding values in each. */
  function metricBlock(values: Record<string, { value: number }>) {
    const ids = { time: randomUUID(), distance: randomUUID(), power: randomUUID() };
    const block = {
      title: "Row intervals",
      notes: "",
      columns: [
        { clientId: ids.time, name: "Time", type: "TIME" as const },
        { clientId: ids.distance, name: "Distance", type: "DISTANCE" as const },
        { clientId: ids.power, name: "Power", type: "POWER" as const },
      ],
      exercises: [{ id: randomUUID(), exerciseId: SQUAT, sets: [{ id: randomUUID(), values }] }],
    };
    return { ids, block };
  }

  it("saves time, distance and power and returns them unchanged", async () => {
    const owner = await loggedIn("owner@example.com");
    const program = await createProgram(owner, "Row");
    const { ids, block } = metricBlock({
      [randomUUID()]: { value: 0 },
    });
    // Replace the placeholder with the real column ids.
    block.exercises[0]!.sets[0]!.values = {
      [ids.time]: { value: 450 },
      [ids.distance]: { value: 365.76 },
      [ids.power]: { value: 250 },
    };
    await save(owner, withBlockOf(program, block)).expect(200);
    const saved = await getProgram(owner, program.id);
    const set = saved.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets[0]!;
    expect(set.values).toEqual({
      [ids.time]: { value: 450 },
      [ids.distance]: { value: 365.76 },
      [ids.power]: { value: 250 },
    });
    expect(saved.weeks[0]!.days[0]!.blocks[0]!.columns.map((c) => c.type)).toEqual(["TIME", "DISTANCE", "POWER"]);
  });

  it("refuses an invalid time on the set and field it belongs to", async () => {
    const owner = await loggedIn("owner@example.com");
    const program = await createProgram(owner, "Row");
    const { ids, block } = metricBlock({});
    block.exercises[0]!.sets[0]!.values = { [ids.time]: { value: -1 } };
    const res = await save(owner, withBlockOf(program, block)).expect(400);
    const messages = Object.entries(res.body.fieldErrors as Record<string, string[]>);
    expect(messages.some(([path, texts]) => path.endsWith(`values.${ids.time}`) && texts.includes("Enter a time from 0:00 to 999:59.99."))).toBe(true);
  });

  it("allows only one column of each metric type in a block", async () => {
    const owner = await loggedIn("owner@example.com");
    const program = await createProgram(owner, "Row");
    const { block } = metricBlock({});
    block.columns.push({ clientId: randomUUID(), name: "Second time", type: "TIME" });
    await save(owner, withBlockOf(program, block)).expect(400);
  });

  it("rounds 1RMs to four decimals in kg", async () => {
    const owner = await loggedIn("owner@example.com");
    const program = await createProgram(owner, "Strength", "IMPERIAL");
    const content = { ...program, oneRepMaxes: [{ exerciseId: SQUAT, value: 315.5 }] };
    const res = await save(owner, content).expect(200);
    expect(res.body.oneRepMaxes[0].value).toBe(315.5);
    const rounded = await save(owner, { ...res.body, oneRepMaxes: [{ exerciseId: SQUAT, value: 143.123456 }] }).expect(200);
    expect(rounded.body.oneRepMaxes[0].value).toBe(143.1235);
  });
});

/** The program with one block replaced: the helper in helpers.ts is not exported for this shape. */
function withBlockOf(program: ProgramContent, block: ProgramContent["weeks"][number]["days"][number]["blocks"][number]): ProgramContent {
  return { ...program, weeks: [{ days: [{ type: "TRAINING", blocks: [block] }, { type: "REST", blocks: [] }] }] };
}

describe("a copy with empty 1RMs (009 FR-028, FR-030)", () => {
  beforeEach(seedExercises);

  /** ben's copy of a public program whose first set has a percentage and a computed weight. */
  async function copied() {
    const { owner, ben, ana } = await users();
    const { program, ids } = await savedProgram(owner);
    program.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets[0]!.values = {
      [ids.reps]: { value: 5 },
      [ids.pct]: { value: 75, source: "manual" },
    };
    await save(owner, { ...program, oneRepMaxes: [{ exerciseId: SQUAT, value: 200 }] }).expect(200);
    await publish(owner, program.id);
    const res = await ben.post(`/api/programs/${program.id}/copy`).set("Content-Type", "application/json").expect(201);
    const copy = await getProgram(ben, res.body.id);
    const weightOf = (p: ProgramContent) => {
      const block = p.weeks[0]!.days[0]!.blocks[0]!;
      return block.exercises[0]!.sets[0]!.values[block.columns.find((c) => c.type === "WEIGHT")!.clientId]!;
    };
    return { ben, ana, copy, weightOf };
  }

  it("can be renamed and saved, and a 1RM calculates the weights", async () => {
    const { ben, copy, weightOf } = await copied();
    const renamed = (await save(ben, { ...copy, name: "Mine" }).expect(200)).body as ProgramContent;
    expect(weightOf(renamed).value).toBeNull();
    expect(renamed.oneRepMaxes).toMatchObject([{ value: null }]);

    const filled = (await save(ben, { ...renamed, oneRepMaxes: [{ exerciseId: SQUAT, value: 100 }] }).expect(200)).body;
    expect(weightOf(filled).value).toBe(75);
  });

  it("can be copied again and shared as trainee by its owner", async () => {
    const { ben, copy } = await copied();
    await ben.post(`/api/programs/${copy.id}/copy`).set("Content-Type", "application/json").expect(201);
    await shareProgram(ben, copy.id, "ana@example.com", "TRAINEE").expect(201);
  });

  it("requires weights again once the lift is removed", async () => {
    const { ben, copy } = await copied();
    const res = await save(ben, { ...copy, oneRepMaxes: [] }).expect(400);
    expect(Object.keys(res.body.fieldErrors)[0]).toMatch(/sets\.0\.values/);
  });
});
