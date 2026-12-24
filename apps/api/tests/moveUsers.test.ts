import { randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { auth } from "../src/lib/supabase/client";
import { limits } from "../src/lib/security/limits";
import { moveUsers } from "../src/modules/users/service";
import { app, close, createAccount, logIn, prisma, reset, savedProgram, seedExercises } from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

/** A user as the previous version left them: a hash in our table and nothing in Auth. */
async function oldUser(email: string, password = "password123", deletedAt: Date | null = null) {
  const id = randomUUID();
  return prisma.user.create({
    data: { id, email, handle: `u-${id}`, passwordHash: await hash(password), deletedAt },
  });
}

const login = (email: string, password = "password123") =>
  request(app).post("/api/auth/login").send({ email, password });

const row = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });

describe("moving existing users (FR-036 to FR-043)", () => {
  it("lets old passwords log in, short and 120 characters long, with the same id", async () => {
    const long = "x".repeat(120);
    const a = await oldUser("a@example.com", "short123");
    const b = await oldUser("b@example.com", long);
    expect(await moveUsers()).toEqual({ moved: 2, linked: 0, failed: [] });
    expect((await login("a@example.com", "short123").expect(200)).body.user.id).toBe(a.id);
    expect((await login("b@example.com", long).expect(200)).body.user.id).toBe(b.id);
  });

  it("leaves programs, shares and exercises as they were (SC-002)", async () => {
    await createAccount("owner@example.com");
    const agent = await logIn("owner@example.com");
    const { program } = await savedProgram(agent);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "owner@example.com" } });
    // Back to the state before the move.
    await auth.deleteUser(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { authLinkedAt: null, passwordHash: await hash("password123") } });
    const snapshot = () =>
      Promise.all([
        prisma.program.findMany(),
        prisma.programHistory.findMany(),
        prisma.programShare.findMany(),
        prisma.exerciseSet.findMany({ orderBy: { id: "asc" } }),
        prisma.exercise.findMany({ orderBy: { id: "asc" } }),
      ]);
    const before = await snapshot();
    await moveUsers();
    expect(await snapshot()).toEqual(before);
    const moved = await logIn("owner@example.com", "password123");
    expect((await moved.get(`/api/programs/${program.id}`).expect(200)).body.name).toBe(program.name);
  });

  it("blocks deleted users and keeps their email reserved", async () => {
    const gone = await oldUser("gone@example.com", "password123", new Date());
    expect((await moveUsers()).moved).toBe(1);
    await login("gone@example.com").expect(401);
    const inAuth = await auth.getUser(gone.id);
    expect(new Date(inAuth!.banned_until!).getTime()).toBeGreaterThan(Date.now());
    await expect(auth.createUser({ email: "gone@example.com", password: "test-password-123" })).rejects.toThrow();
  });

  it("blocks a deleted user that was linked but not blocked yet", async () => {
    const user = await createAccount();
    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });
    await moveUsers();
    expect((await auth.getUser(user.id))!.banned_until).toBeDefined();
  });

  it("changes nothing on a second run and keeps a password changed since", async () => {
    const user = await oldUser("a@example.com");
    await moveUsers();
    await auth.updateUser(user.id, { password: "a-new-password-1" });
    const before = await row(user.id);
    expect(await moveUsers()).toEqual({ moved: 0, linked: 1, failed: [] });
    expect(await row(user.id)).toEqual(before);
    limits.reset();
    await login("a@example.com", "a-new-password-1").expect(200);
    await login("a@example.com").expect(401);
  });

  it("links a user that Auth already has, when the id and email match", async () => {
    const user = await oldUser("a@example.com");
    await auth.createUser({ id: user.id, email: user.email, password: "password-kept-1", email_confirm: true });
    expect(await moveUsers()).toEqual({ moved: 1, linked: 0, failed: [] });
    expect((await row(user.id)).authLinkedAt).not.toBeNull();
    await login("a@example.com", "password-kept-1").expect(200);
  });

  it("fails both of two emails equal ignoring case, and goes on with the others", async () => {
    const lower = await oldUser("twin@example.com");
    const upper = await oldUser("Twin@example.com");
    const fine = await oldUser("fine@example.com");
    const result = await moveUsers();
    expect(result.moved).toBe(1);
    expect(result.failed.map((f) => f.id).sort()).toEqual([lower.id, upper.id].sort());
    expect((await row(fine.id)).authLinkedAt).not.toBeNull();
    expect((await row(lower.id)).authLinkedAt).toBeNull();
  });

  it("fails an email that Auth holds under another id", async () => {
    await auth.createUser({ email: "taken@example.com", password: "someone-elses-1", email_confirm: true });
    const user = await oldUser("taken@example.com");
    const result = await moveUsers();
    expect(result.failed).toEqual([{ id: user.id, reason: expect.stringContaining("already") }]);
  });

  it("keeps every hash while anyone is not linked, and clears all when everyone is", async () => {
    await auth.createUser({ email: "taken@example.com", password: "someone-elses-1", email_confirm: true });
    const fine = await oldUser("fine@example.com");
    const stuck = await oldUser("taken@example.com");
    await moveUsers();
    expect((await row(fine.id)).passwordHash).not.toBeNull();
    await prisma.user.delete({ where: { id: stuck.id } });
    await moveUsers();
    expect((await row(fine.id)).passwordHash).toBeNull();
  });
});
