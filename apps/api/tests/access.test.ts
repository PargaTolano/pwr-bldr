import type { ProgramContent } from "@pwr-bldr/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  type Agent,
  JSON_TYPE,
  close,
  prisma,
  reset,
  save,
  savedProgram,
  seedExercises,
  shareProgram,
  users,
} from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

type Role = "OWNER" | "FULL" | "VIEW_COPY" | "TRAINEE" | "NONE";

/** Expected status per route and role (research R2). */
const table: Record<string, Record<Role, number>> = {
  view: { OWNER: 200, FULL: 200, VIEW_COPY: 200, TRAINEE: 200, NONE: 404 },
  save: { OWNER: 200, FULL: 200, VIEW_COPY: 403, TRAINEE: 403, NONE: 404 },
  copy: { OWNER: 201, FULL: 201, VIEW_COPY: 201, TRAINEE: 403, NONE: 404 },
  listShares: { OWNER: 200, FULL: 403, VIEW_COPY: 403, TRAINEE: 403, NONE: 404 },
  share: { OWNER: 201, FULL: 403, VIEW_COPY: 403, TRAINEE: 403, NONE: 404 },
  history: { OWNER: 200, FULL: 403, VIEW_COPY: 403, TRAINEE: 403, NONE: 404 },
  delete: { OWNER: 204, FULL: 403, VIEW_COPY: 403, TRAINEE: 403, NONE: 404 },
};

/** A program and an agent holding the given role on it. */
async function setup(role: Role): Promise<{ agent: Agent; id: string; program: ProgramContent }> {
  const { owner, ana } = await users();
  const { program } = await savedProgram(owner);
  if (role === "OWNER") return { agent: owner, id: program.id, program };
  if (role === "NONE") return { agent: ana, id: program.id, program };
  const res = await shareProgram(owner, program.id, "ana@example.com", role).expect(201);
  const id = res.body.coachedCopyId ?? program.id;
  return { agent: ana, id, program: (await owner.get(`/api/programs/${id}`)).body };
}

describe("program access", () => {
  for (const role of ["OWNER", "FULL", "VIEW_COPY", "TRAINEE", "NONE"] as Role[]) {
    it(`gives ${role} exactly its rights`, async () => {
      const { agent, id, program } = await setup(role);
      const view = await agent.get(`/api/programs/${id}`);
      expect(view.status).toBe(table.view![role]);
      if (role !== "NONE") expect(view.body.access.role).toBe(role);
      expect((await save(agent, program)).status).toBe(table.save![role]);
      expect((await agent.post(`/api/programs/${id}/copy`).set(JSON_TYPE)).status).toBe(table.copy![role]);
      expect((await agent.get(`/api/programs/${id}/shares`)).status).toBe(table.listShares![role]);
      expect(
        (await agent.post(`/api/programs/${id}/shares`).send({ email: "ben@example.com", level: "FULL" })).status,
      ).toBe(table.share![role]);
      expect((await agent.get(`/api/programs/${id}/history`)).status).toBe(table.history![role]);
      expect((await agent.delete(`/api/programs/${id}`).set(JSON_TYPE)).status).toBe(table.delete![role]);
    });
  }

  it("refuses a revoked share and a deleted program", async () => {
    const { owner, ana } = await users();
    const { program } = await savedProgram(owner);
    const shared = await shareProgram(owner, program.id, "ana@example.com", "FULL").expect(201);
    await ana.get(`/api/programs/${program.id}`).expect(200);
    await owner.delete(`/api/programs/${program.id}/shares/${shared.body.share.id}`).set(JSON_TYPE).expect(204);
    await ana.get(`/api/programs/${program.id}`).expect(404);

    await shareProgram(owner, program.id, "ana@example.com", "FULL").expect(201);
    await owner.delete(`/api/programs/${program.id}`).set(JSON_TYPE).expect(204);
    await ana.get(`/api/programs/${program.id}`).expect(404);
    expect(await prisma.programShare.count()).toBe(2);
  });
});
