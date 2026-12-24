import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type Agent, app, close, createAccount, loggedIn, prisma, reset } from "./helpers";

const dir = join(process.env.UPLOADS_DIR as string, "profiles");
const files = async () =>
  (await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => [])).filter((e) => e.isFile()).map((e) => e.name);

/** The first bytes of a PNG of this size: the signature and the header chunk. */
function png(width = 256, height = 256, extra = 0) {
  const data = Buffer.alloc(33 + extra);
  data.write("\x89PNG\r\n\x1a\n", "latin1");
  data.writeUInt32BE(13, 8);
  data.write("IHDR", 12, "latin1");
  data.writeUInt32BE(width, 16);
  data.writeUInt32BE(height, 20);
  return data;
}

const base = {
  handle: "a", displayName: "", bio: "", showReviews: true, featurePrograms: true, acceptTrainees: false,
  removePicture: false,
};

function put(agent: Agent, data: Partial<typeof base> = {}, picture?: Buffer) {
  const req = agent
    .put("/api/account/profile")
    .set("X-Requested-With", "pwr-bldr")
    .field("data", JSON.stringify({ ...base, ...data }));
  return picture ? req.attach("picture", picture, "me.png") : req;
}

const get = async (agent: Agent) => (await agent.get("/api/account/profile").expect(200)).body.profile;

beforeEach(async () => {
  await reset();
  await rm(dir, { recursive: true, force: true });
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
  await close();
});

describe("profile", () => {
  it("starts with a handle from the email, no contact details and the drawn defaults", async () => {
    const agent = await loggedIn();
    expect(await get(agent)).toEqual({
      handle: "a", handleChangeableAt: null, displayName: null, bio: null, pictureUrl: null,
      showReviews: true, featurePrograms: true, acceptTrainees: false,
    });
  });

  it("needs a session and the upload header", async () => {
    await request(app).get("/api/account/profile").expect(401);
    const agent = await loggedIn();
    await agent.put("/api/account/profile").field("data", JSON.stringify(base)).expect(400);
  });

  it("stores every field together", async () => {
    const agent = await loggedIn();
    const res = await put(agent, {
      displayName: "  Coach Rivera ", bio: "Lifts.", showReviews: false, featurePrograms: false, acceptTrainees: true,
    }).expect(200);
    expect(res.body.profile).toMatchObject({
      displayName: "Coach Rivera", bio: "Lifts.", showReviews: false, featurePrograms: false, acceptTrainees: true,
    });
    expect((await agent.get("/api/auth/me").expect(200)).body.user.displayName).toBe("Coach Rivera");
  });

  it("refuses long texts, saving nothing", async () => {
    const agent = await loggedIn();
    const res = await put(agent, { displayName: "x".repeat(51), bio: "x".repeat(161), acceptTrainees: true }).expect(400);
    expect(Object.keys(res.body.fieldErrors).sort()).toEqual(["bio", "displayName"]);
    expect((await get(agent)).acceptTrainees).toBe(false);
  });

  it("counts characters, not UTF-16 units", async () => {
    await put(await loggedIn(), { bio: "🏋".repeat(160) }).expect(200);
  });

  it.each(["ab", "x".repeat(31), "has space", "at@sign"])("refuses the new handle %j", async (handle) => {
    const res = await put(await loggedIn(), { handle }).expect(400);
    expect(res.body.fieldErrors.handle).toBeTruthy();
  });

  it("refuses a handle taken in another letter case, deleted accounts included", async () => {
    const other = await createAccount("taken@example.com");
    await prisma.user.update({ where: { id: other.id }, data: { deletedAt: new Date() } });
    const agent = await loggedIn();
    const res = await put(agent, { handle: "TAKEN", bio: "new" }).expect(409);
    expect(res.body.fieldErrors.handle).toEqual(["This handle is taken."]);
    expect(await get(agent)).toMatchObject({ handle: "a", bio: null, handleChangeableAt: null });
  });

  it("allows one change in 30 days, and says when the next is", async () => {
    const agent = await loggedIn();
    const first = await put(agent, { handle: "coach" }).expect(200);
    const until = Date.parse(first.body.profile.handleChangeableAt);
    expect(until - Date.now()).toBeGreaterThan(29 * 86_400_000);
    const res = await put(agent, { handle: "Coach" }).expect(400);
    expect(res.body.fieldErrors.handle[0]).toMatch(/^You can change your handle again on \w+ \d+, \d{4}\.$/);
    // Saving other fields keeps working and does not restart the wait.
    const again = await put(agent, { handle: "coach", bio: "b" }).expect(200);
    expect(again.body.profile.handleChangeableAt).toBe(first.body.profile.handleChangeableAt);
    await prisma.user.updateMany({ data: { handleChangedAt: new Date(Date.now() - 31 * 86_400_000) } });
    await put(agent, { handle: "Coach" }).expect(200);
  });

  it("keeps a handle from an email that is outside the limits", async () => {
    const agent = await loggedIn("j+o@example.com");
    const res = await put(agent, { handle: "j+o", bio: "b" }).expect(200);
    expect(res.body.profile.handleChangeableAt).toBeNull();
  });

  it("gives a free handle to only one of two users saving it at once", async () => {
    const [a, b] = [await loggedIn("a@example.com"), await loggedIn("b@example.com")];
    const results = await Promise.all([put(a, { handle: "same" }), put(b, { handle: "SAME" })]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe("profile picture", () => {
  it("is stored, served to signed-in users, replaced and removed", async () => {
    const agent = await loggedIn();
    const first = (await put(agent, {}, png()).expect(200)).body.profile.pictureUrl as string;
    expect(first).toMatch(/^\/api\/uploads\/profiles\/[0-9a-f-]+\/[0-9a-f-]+\.png$/);
    await (await loggedIn("b@example.com"))
      .get(first).expect(200).expect("Content-Type", /image\/png/).expect("X-Content-Type-Options", "nosniff");
    await request(app).get(first).expect(401);
    const second = (await put(agent, {}, png(300, 400)).expect(200)).body.profile.pictureUrl as string;
    expect(second).not.toBe(first);
    expect(await files()).toHaveLength(1);
    await agent.get(first).expect(404);
    expect((await put(agent, { bio: "kept" }).expect(200)).body.profile.pictureUrl).toBe(second);
    expect((await put(agent, { removePicture: true }).expect(200)).body.profile.pictureUrl).toBeNull();
    expect(await files()).toEqual([]);
    expect((await agent.get("/api/auth/me").expect(200)).body.user.pictureUrl).toBeNull();
  });

  it.each([
    ["smaller than 256 × 256", png(200, 200), /256 × 256/],
    ["over 5 MB", png(256, 256, 5 * 1024 * 1024), /5 MB/],
    ["a GIF", Buffer.from("GIF89a\x00\x01\x00\x01", "latin1"), /PNG or JPG/],
    ["a cut off PNG", Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), /PNG or JPG/],
  ])("refuses a picture that is %s, with the reason", async (_, picture, reason) => {
    const agent = await loggedIn();
    const res = await put(agent, { bio: "no" }, picture).expect(400);
    expect(res.body.fieldErrors.picture[0]).toMatch(reason);
    expect(await get(agent)).toMatchObject({ bio: null, pictureUrl: null });
    expect(await files()).toEqual([]);
  });

  it("keeps the old picture when the save fails", async () => {
    const agent = await loggedIn();
    const old = (await put(agent, {}, png()).expect(200)).body.profile.pictureUrl as string;
    await createAccount("taken@example.com");
    await put(agent, { handle: "taken" }, png()).expect(409);
    const spy = vi.spyOn(prisma.user, "update").mockRejectedValueOnce(new Error("boom"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await put(agent, {}, png()).expect(500);
    spy.mockRestore();
    log.mockRestore();
    expect((await get(agent)).pictureUrl).toBe(old);
    expect(await files()).toHaveLength(1);
  });
});
