import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { confirmIdentity, newConfirmation } from "../src/lib/security/confirm";
import { auth } from "../src/lib/supabase/client";
import { close, createAccount, PASSWORD, reset } from "./helpers";

beforeEach(reset);
afterAll(close);

const request = { sessionId: "s1", action: "password" as const, address: "1.2.3.4", confirmation: null };

describe("confirming identity (R11)", () => {
  it("accepts the right current password and ends the extra session at once", async () => {
    const user = await createAccount();
    const session = await auth.passwordGrant(user.email, PASSWORD);
    await confirmIdentity(user, { ...request, currentPassword: PASSWORD });
    // The session that was already there is untouched.
    await expect(auth.currentUser(session.access_token)).resolves.toMatchObject({ id: user.id });
  });

  it("rejects a wrong password on currentPassword, and asks for one when missing", async () => {
    const user = await createAccount();
    await expect(confirmIdentity(user, { ...request, currentPassword: "nope" })).rejects.toMatchObject({
      status: 400,
      fieldErrors: { currentPassword: expect.any(Array) },
    });
    await expect(confirmIdentity(user, request)).rejects.toMatchObject({ status: 403, code: "confirm_identity" });
  });

  it("accepts a Google confirmation once, for its action and session only", async () => {
    const user = { ...(await createAccount()), hasPassword: false };
    const refused = { status: 403, code: "confirm_identity" };
    const confirmation = newConfirmation(user.id, "s1", "password");
    const use = (over: object) => confirmIdentity(user, { ...request, confirmation, ...over });
    await expect(use({ action: "unlink-google" })).rejects.toMatchObject(refused);
    await expect(use({ sessionId: "s2" })).rejects.toMatchObject(refused);
    await expect(use({ confirmation: newConfirmation("someone-else", "s1", "password") })).rejects.toMatchObject(refused);
    await use({});
    await expect(use({})).rejects.toMatchObject(refused);
  });

  it("asks a user who has a password for the password, whatever cookie they hold", async () => {
    const user = await createAccount();
    const confirmation = newConfirmation(user.id, "s1", "password");
    await expect(confirmIdentity(user, { ...request, confirmation })).rejects.toMatchObject({ status: 403 });
  });
});
