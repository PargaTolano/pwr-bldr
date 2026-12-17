import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { app, close, loggedIn, prisma, reset } from "./helpers";
import { create } from "./upload";

const dir = process.env.UPLOADS_DIR as string;
const png = Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.alloc(20)]);
const jpg = Buffer.concat([Buffer.from("\xff\xd8\xff", "latin1"), Buffer.alloc(20)]);
/** Every file under the uploads folder. */
const files = async () =>
  (await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])).filter((e) => e.isFile());

beforeEach(async () => {
  await reset();
  await rm(join(dir, "exercises"), { recursive: true, force: true });
  await rm(join(dir, "tmp"), { recursive: true, force: true });
});
afterAll(close);

describe("exercise images", () => {
  it("stores images in order and serves them to the creator only", async () => {
    const agent = await loggedIn();
    // The names and extensions sent by the client do not matter.
    const res = await create(agent, { name: "Row" }, [[png, "../a.jpg"], [jpg, "b.txt"]]).expect(201);
    const [first, second] = res.body.images as string[];
    expect(first).toMatch(new RegExp(`^/api/uploads/exercises/${res.body.id}/[0-9a-f-]+\\.png$`));
    expect(second).toMatch(/\.jpg$/);
    await agent
      .get(first!)
      .expect(200)
      .expect("Content-Type", /image\/png/)
      .expect("X-Content-Type-Options", "nosniff");
    await request(app).get(first!).expect(401);
    await (await loggedIn("b@example.com")).get(first!).expect(404);
    await agent.get(`/api/uploads/exercises/${res.body.id}/other.png`).expect(404);
    await agent.get(`/api/uploads/exercises/${res.body.id}/..%2F..%2Fpasswd`).expect(404);
  });

  it.each([
    ["a text file named .jpg", [[Buffer.from("hello"), "a.jpg"]]],
    ["a file over 5 MB", [[Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)]), "big.png"]]],
    ["a sixth file", Array.from({ length: 6 }, () => [png, "a.png"])],
    ["a good and a bad file", [[png, "a.png"], [Buffer.from("<svg/>"), "b.svg"]]],
  ] as [string, [Buffer, string][]][])("rejects %s and keeps nothing", async (_, images) => {
    const agent = await loggedIn();
    const res = await create(agent, { name: "Row" }, images).expect(400);
    expect(res.body.fieldErrors.images[0]).toMatch(/JPEG, PNG, WebP or GIF.*5 MB/);
    expect(await prisma.exercise.count()).toBe(0);
    expect(await files()).toEqual([]);
  });

  it("removes the files when the database insert fails", async () => {
    const agent = await loggedIn();
    const spy = vi.spyOn(prisma.exercise, "create").mockRejectedValueOnce(new Error("boom"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await create(agent, { name: "Row" }, [[png, "a.png"]]).expect(500);
    expect(spy).toHaveBeenCalled();
    expect(await files()).toEqual([]);
    spy.mockRestore();
    log.mockRestore();
  });
});
