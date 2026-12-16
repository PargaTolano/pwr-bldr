import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { close, createProgram, loggedIn, prisma, reset, save } from "./helpers";

beforeEach(reset);
afterAll(close);

const weeks = [
  {
    days: [
      { type: "TRAINING" as const, blocks: [
        { title: "A", notes: "n", columns: [{ clientId: "00000000-0000-4000-8000-000000000001", name: "Exercise", type: "EXERCISE" as const }], rows: [] },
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
