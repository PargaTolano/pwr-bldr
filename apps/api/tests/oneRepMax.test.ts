import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { close, createProgram, fullBlock, loggedIn, reset, save, seedExercises, SQUAT, PLANK, withBlock } from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

const row = (ids: ReturnType<typeof fullBlock>["ids"]) => ({
  exerciseId: SQUAT,
  sets: [
    {
      values: {
        [ids.reps]: { value: 5 },
        [ids.pct]: { value: 80 },
        // Tampered values: the server must overwrite them.
        [ids.weight]: { value: 999, source: "computed" as const },
        [ids.rpe]: { value: 1, source: "computed" as const },
      },
    },
  ],
});

describe("1RM and calculations", () => {
  it("exposes the calculation endpoints", async () => {
    const agent = await loggedIn();
    const max = await agent.post("/api/calc/one-rep-max").send({ weight: 90, reps: 5 }).expect(200);
    expect(max.body.oneRepMax).toBeCloseTo(103.9, 1);
    await agent.post("/api/calc/one-rep-max").send({ weight: 90, reps: 21 }).expect(400);
    const preview = await agent
      .post("/api/calc/preview")
      .send({
        unitSystem: "METRIC",
        oneRepMaxes: [{ exerciseId: SQUAT, value: 100 }],
        rows: [
          { key: "a", exerciseId: SQUAT, anchor: "percentage", percentage: 80, reps: 5, rpeMode: "computed" },
          { key: "b", exerciseId: PLANK, anchor: "percentage", percentage: 80, rpeMode: "none" },
        ],
      })
      .expect(200);
    expect(preview.body.results[0]).toMatchObject({ key: "a", weight: 80 });
    expect(preview.body.results[1]).toEqual({ key: "b", weight: null, missingOneRepMax: true });
  });

  it("recomputes on save and follows 1RM changes", async () => {
    const agent = await loggedIn();
    const { ids, block } = fullBlock();
    block.exercises = [row(ids)];
    const program = withBlock(await createProgram(agent), block);
    program.oneRepMaxes = [{ exerciseId: SQUAT, value: 100 }];
    const first = await save(agent, program).expect(200);
    const values = (body: typeof program) => body.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets[0]!.values;
    expect(values(first.body)[ids.weight]).toEqual({ value: 80, source: "computed" });
    expect(values(first.body)[ids.rpe]?.value).toBeGreaterThan(1);

    const changed = { ...first.body, oneRepMaxes: [{ exerciseId: SQUAT, value: 120 }] };
    const second = await save(agent, changed).expect(200);
    expect(values(second.body)[ids.weight]?.value).toBe(96);
  });

  it("refuses a percentage set without a 1RM", async () => {
    const agent = await loggedIn();
    const { ids, block } = fullBlock();
    block.exercises = [row(ids)];
    const res = await save(agent, withBlock(await createProgram(agent), block)).expect(400);
    const key = `program.weeks.0.days.0.blocks.0.exercises.0.sets.0.values.${ids.weight}`;
    expect(res.body.fieldErrors[key]).toEqual(["Set a 1RM for this exercise."]);
  });
});
