import type { ProgramContent } from "@pwr-bldr/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  type Agent, close, createProgram, getProgram, prisma, publish, reset, save, shareProgram, users,
} from "./helpers";

beforeEach(reset);
afterAll(close);

const put = (agent: Agent, program: ProgramContent, over: Record<string, unknown>) =>
  save(agent, { ...program, ...over } as ProgramContent);

/** A public program of `agent` with these tags. */
async function tagged(agent: Agent, name: string, tags: string[]) {
  const program = await createProgram(agent, name);
  await put(agent, program, { tags }).expect(200);
  return publish(agent, program.id);
}

const suggest = async (agent: Agent, q = "") =>
  (await agent.get(`/api/hub/tags?q=${encodeURIComponent(q)}`).expect(200)).body.tags as string[];

const hub = async (agent: Agent, query: string) =>
  (await agent.get(`/api/hub/programs?${query}`).expect(200)).body as {
    total: number;
    matching: number;
    programs: { name: string; tags: string[] }[];
  };

describe("tags and description (FR-018, FR-019, FR-023)", () => {
  it("is saved by the owner and by full permissions, in order", async () => {
    const { owner, ana } = await users();
    const program = await createProgram(owner);
    const saved = (await put(owner, program, { tags: ["Strength", " 4 days "], description: " Heavy " }).expect(200)).body;
    expect(saved).toMatchObject({ tags: ["Strength", "4 days"], description: "Heavy" });

    await shareProgram(owner, program.id, "ana@example.com", "FULL").expect(201);
    const theirs = await getProgram(ana, program.id);
    const after = (await put(ana, theirs, { tags: ["Volume"], description: "" }).expect(200)).body;
    expect(after).toMatchObject({ tags: ["Volume"], description: "" });
  });

  it.each(["VIEW_COPY", "TRAINEE"] as const)("is refused for %s", async (level) => {
    const { owner, ana } = await users();
    const program = await createProgram(owner);
    // Edited first: a trainee's copy of an untouched empty program repeats its history hash.
    await put(owner, program, { tags: ["Strength"] }).expect(200);
    await shareProgram(owner, program.id, "ana@example.com", level).expect(201);
    const id = level === "TRAINEE" ? (await ana.get("/api/programs").expect(200)).body[0].id : program.id;
    await put(ana, await getProgram(ana, id), { tags: ["Mine"] }).expect(403);
  });

  it("is refused for a visitor", async () => {
    const { owner, ben } = await users();
    const published = await tagged(owner, "A", []);
    await put(ben, published, { tags: ["Mine"] }).expect(403);
  });

  it.each([
    ["6 tags", { tags: ["a", "b", "c", "d", "e", "f"] }],
    ["25 characters", { tags: ["x".repeat(25)] }],
    ["a repeat by case", { tags: ["Power", " power "] }],
    ["161 characters of description", { description: "x".repeat(161) }],
  ])("refuses %s", async (_, over) => {
    const { owner } = await users();
    await put(owner, await createProgram(owner), over).expect(400);
  });

  it("keeps what a save does not send, and records changes in history", async () => {
    const { owner } = await users();
    const program = await createProgram(owner);
    const entries = () => prisma.programHistory.count({ where: { programId: program.id } });

    const tags = (await put(owner, program, { tags: ["Strength"] }).expect(200)).body as ProgramContent;
    expect(await entries()).toBe(2);
    const described = (await put(owner, tags, { description: "Heavy" }).expect(200)).body as ProgramContent;
    expect(await entries()).toBe(3);

    const { tags: _t, description: _d, ...rest } = described;
    const kept = (await save(owner, { ...rest, name: "Renamed" } as ProgramContent).expect(200)).body;
    expect(kept).toMatchObject({ tags: ["Strength"], description: "Heavy" });
    const latest = await prisma.programHistory.findFirstOrThrow({
      where: { programId: program.id },
      orderBy: { createdAt: "desc" },
    });
    expect(JSON.stringify(latest)).toContain("Strength");
    expect(JSON.stringify(latest)).toContain("Heavy");
  });
});

describe("tag suggestions (FR-020)", () => {
  it("never returns a tag used only by private or deleted programs", async () => {
    const { owner, ben } = await users();
    await put(owner, await createProgram(owner, "Private"), { tags: ["Secret"] }).expect(200);
    const gone = await tagged(owner, "Gone", ["Deleted tag"]);
    await owner.delete(`/api/programs/${gone.id}`).set("Content-Type", "application/json").expect(204);
    await tagged(owner, "Seen", ["Shown"]);
    expect(await suggest(ben)).toEqual(["Shown"]);
    expect(await suggest(ben, "sec")).toEqual([]);
  });

  it("gives the most used spelling, names that start with the text first", async () => {
    const { owner, ana, ben } = await users();
    await tagged(owner, "One", ["Powerlifting", "Raw power"]);
    await tagged(ana, "Two", ["POWERLIFTING", "Raw Power"]);
    await tagged(ben, "Three", ["Powerlifting", "Raw Power", "Power endurance"]);
    await tagged(ben, "Four", ["raw power"]);
    expect(await suggest(ben, " POW ")).toEqual(["Powerlifting", "Power endurance", "Raw Power"]);
    // Without text, the most used.
    expect(await suggest(ben)).toEqual(["Raw Power", "Powerlifting", "Power endurance"]);
  });

  it("gives at most 8, with % and _ as plain text", async () => {
    const { owner } = await users();
    await tagged(owner, "One", ["a1", "a2", "a3", "a4", "a5"]);
    await tagged(owner, "Two", ["a6", "a7", "a8", "a9", "100%"]);
    expect(await suggest(owner, "a")).toHaveLength(8);
    expect(await suggest(owner, "%")).toEqual(["100%"]);
    expect(await suggest(owner, "_")).toEqual([]);
  });
});

describe("the tag filter (FR-046)", () => {
  it("requires all the tags, by key, together with search and order", async () => {
    const { owner } = await users();
    await tagged(owner, "Bravo block", ["Hypertrophy", "Upper/lower"]);
    await tagged(owner, "Alpha block", ["hypertrophy", "UPPER/LOWER", "Volume"]);
    await tagged(owner, "Only one", ["Hypertrophy"]);
    const both = "tag=HYPERTROPHY&tag=%20upper%2Flower%20";

    const found = await hub(owner, `${both}&sort=name`);
    expect(found).toMatchObject({ total: 3, matching: 2 });
    expect(found.programs.map((p) => p.name)).toEqual(["Alpha block", "Bravo block"]);
    // A card keeps all of its tags, not only the filtered ones.
    expect(found.programs[0]!.tags).toHaveLength(3);
    expect((await hub(owner, `${both}&q=bravo`)).matching).toBe(1);
    expect((await hub(owner, "tag=Volume")).matching).toBe(1);
    expect((await hub(owner, "tag=Hypertrophy&tag=hypertrophy")).matching).toBe(3);
    expect((await hub(owner, "tag=Nothing")).matching).toBe(0);
  });

  it("refuses more than 5 tags", async () => {
    const { owner } = await users();
    await owner.get("/api/hub/programs?tag=a&tag=b&tag=c&tag=d&tag=e&tag=f").expect(400);
  });
});
