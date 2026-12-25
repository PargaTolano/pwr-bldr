import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as passkeys from "../src/lib/passkeys";
import { mockApi, openEditor, PID, program, renderAt } from "./helpers";

const me = { id: "u", email: "coach@example.com", handle: "coach", displayName: null, pictureUrl: null };
const APP = { id: "11111111-1111-4111-8111-111111111111", type: "totp" };
const KEY = { id: "22222222-2222-4222-8222-222222222222", type: "webauthn" };
const step = (methods: object[] = [APP]) => ({ methods, recoveryCodes: true, phone: null });
const signedOut = () => ({ status: 401, body: {} });

beforeEach(() => vi.spyOn(passkeys, "passkeysSupported").mockReturnValue(true));
afterEach(() => vi.restoreAllMocks());

function open(methods: object[] = [APP], handlers: Parameters<typeof mockApi>[0] = {}) {
  let signedIn = false;
  const signIn = () => ((signedIn = true), { body: { user: me } });
  const calls = mockApi({
    "GET /auth/me": () => (signedIn ? { body: { user: me } } : signedOut()),
    "GET /auth/second-step": () => ({ body: step(methods) }),
    "POST /auth/second-step/challenge": () => ({ body: { challengeId: "c", webauthn: { challenge: "x" } } }),
    "POST /auth/second-step/verify": signIn,
    "GET /programs": () => ({ body: [] }),
    ...handlers,
  });
  return { calls, ...renderAt("/second-step") };
}

describe("the second step", () => {
  it("takes the code of an authenticator app and signs in", async () => {
    let sent: object | undefined;
    const { user, router } = open([APP], {
      "POST /auth/second-step/verify": (body) => {
        sent = body;
        return { status: 400, body: { code: "link_expired", fieldErrors: { code: ["That code is not right."] } } };
      },
    });
    await user.type(await screen.findByLabelText("Verification code"), "123456");
    await user.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("That code is not right.")).toBeInTheDocument();
    expect(sent).toEqual({ methodId: APP.id, challengeId: "c", code: "123456" });
    expect(router.state.location.pathname).toBe("/second-step");
  });

  it("offers each method and the recovery codes", async () => {
    let sent: object | undefined;
    const { user, router } = open([APP, KEY], {
      "POST /auth/second-step/verify": (body) => ((sent = body), { body: { user: me } }),
      "GET /auth/me": () => (sent ? { body: { user: me } } : signedOut()),
    });
    const choice = await screen.findByRole("radiogroup", { name: "Second step" });
    expect(within(choice).getAllByRole("radio").map((r) => r.textContent)).toEqual([
      "Authenticator app",
      "Security key or passkey",
      "Recovery code",
    ]);
    await user.click(within(choice).getByRole("radio", { name: "Recovery code" }));
    await user.type(screen.getByLabelText("Recovery code", { selector: "input" }), "abcd1234abcd1234");
    await user.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/programs"));
    expect(sent).toEqual({ recoveryCode: "abcd1234abcd1234" });
  });

  it("signs in with a passkey", async () => {
    vi.spyOn(passkeys, "signWithPasskey").mockResolvedValue({ id: "cred" });
    const { user, calls } = open([KEY]);
    await user.click(await screen.findByRole("button", { name: "Use security key or passkey" }));
    await waitFor(() => expect(calls).toContain("POST /auth/second-step/verify"));
  });

  it("explains a browser without passkeys", async () => {
    vi.spyOn(passkeys, "passkeysSupported").mockReturnValue(false);
    open([KEY]);
    expect(await screen.findByText(/This browser cannot use security keys or passkeys/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Use security key or passkey" })).not.toBeInTheDocument();
  });

  it("asks for the removal email when every method is lost", async () => {
    const { user, calls } = open([APP], { "POST /auth/second-step/removal": () => ({ status: 202, body: {} }) });
    await user.click(await screen.findByRole("button", { name: "Remove two-factor by email. It takes 7 days." }));
    expect(await screen.findByText(/Check your email to confirm/)).toBeInTheDocument();
    expect(calls).toContain("POST /auth/second-step/removal");
  });

  it("goes to login without a session", async () => {
    const { router } = open([APP], { "GET /auth/second-step": signedOut, "GET /auth/config": () => ({ body: {} }) });
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });

  it("follows a login with the password", async () => {
    mockApi({
      "GET /auth/me": signedOut,
      "GET /auth/config": () => ({ body: { google: false, sms: false } }),
      "POST /auth/login": () => ({ body: { secondStep: step() } }),
      "GET /auth/second-step": () => ({ body: step() }),
    });
    const { user, router } = renderAt("/login");
    await user.type(await screen.findByLabelText("Email"), me.email);
    await user.type(screen.getByLabelText("Password"), "password-123456");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/second-step"));
  });
});

describe("while editing (FR-029)", () => {
  it("asks for the second step in the dialog and keeps the draft", async () => {
    let signedIn = false;
    const saved = program();
    const { user, calls } = await openEditor(saved, {
      "PUT /programs/00000000-0000-4000-8000-000000000100/content": () =>
        signedIn ? { body: saved } : { status: 401, body: {} },
      "GET /auth/config": () => ({ body: { google: false, sms: false } }),
      "POST /auth/login": () => ({ body: { secondStep: step() } }),
      "POST /auth/second-step/challenge": () => ({ body: { challengeId: "c" } }),
      "POST /auth/second-step/verify": () => ((signedIn = true), { body: { user: me } }),
    });
    await user.type(await screen.findByLabelText("Program name"), " kept");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    const login = within(await screen.findByRole("dialog", { name: "Log in to save" }));
    await user.type(login.getByLabelText("Email"), me.email);
    await user.type(login.getByLabelText("Password"), "password-123456");
    await user.click(login.getByRole("button", { name: "Log in" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Finish signing in" }));
    await user.type(await dialog.findByLabelText("Verification code"), "123456");
    await user.click(dialog.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls.filter((c) => c === `PUT /programs/${PID}/content`)).toHaveLength(2);
  });
});

describe("two-factor in Security", () => {
  const security = (twoFactor: object) => ({
    email: me.email,
    phone: null,
    methods: {
      email: { primary: true, set: true, changedAt: null },
      google: { primary: false, linked: false, email: null },
    },
    twoFactor: { totp: [], sms: [], webauthn: [], recoveryCodesLeft: null, removalAt: null, ...twoFactor },
  });
  const CODES = Array.from({ length: 10 }, (_, i) => `code${i}`);

  function openSecurity(twoFactor: object = {}, handlers: Parameters<typeof mockApi>[0] = {}) {
    const calls = mockApi({
      "GET /auth/me": () => ({ body: { user: me } }),
      "GET /auth/config": () => ({ body: { google: false, sms: true } }),
      "GET /account/security": () => ({ body: security(twoFactor) }),
      ...handlers,
    });
    return { calls, ...renderAt("/account/security") };
  }
  const card = async () => within(await screen.findByRole("region", { name: "Two-factor authentication" }));

  it("sets up the first method, then shows the codes to copy or download (FR-058, FR-088)", async () => {
    const { user } = openSecurity({}, {
      "POST /account/two-factor": () => ({
        body: { methodId: APP.id, challengeId: "c", totp: { qr: "data:image/svg+xml;base64,AA==", secret: "SECRET" } },
      }),
      [`POST /account/two-factor/${APP.id}/verify`]: () => ({ body: { recoveryCodes: CODES } }),
    });
    const copy = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    URL.createObjectURL = vi.fn(() => "blob:codes");
    URL.revokeObjectURL = vi.fn();
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const section = await card();
    await user.click(section.getAllByRole("button", { name: "Set up" })[0]!);
    const dialog = within(await screen.findByRole("dialog", { name: "Set up an authenticator app" }));
    expect(dialog.getByText("Your other devices will be signed out.")).toBeInTheDocument();
    await user.type(dialog.getByLabelText("Current password"), "right");
    await user.click(dialog.getByRole("button", { name: "Continue" }));
    expect(await dialog.findByRole("img", { name: /QR code/ })).toBeInTheDocument();
    expect(dialog.getByText("SECRET")).toBeInTheDocument();
    await user.type(dialog.getByLabelText("Verification code"), "123456");
    await user.click(dialog.getByRole("button", { name: "Verify" }));
    const codes = within(await screen.findByRole("dialog", { name: "Save your recovery codes" }));
    expect(codes.getAllByRole("listitem")).toHaveLength(10);
    await user.click(codes.getByRole("button", { name: "Copy" }));
    expect(copy).toHaveBeenCalledWith(CODES.join("\n"));
    await user.click(codes.getByRole("button", { name: "Download" }));
    expect(clicked).toHaveBeenCalled();
    await user.click(codes.getByRole("button", { name: "I saved them" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("asks for a phone before text messages", async () => {
    const { user } = openSecurity();
    const section = await card();
    await user.click(section.getAllByRole("button", { name: "Set up" })[1]!);
    const dialog = within(await screen.findByRole("dialog", { name: "Set up text messages" }));
    await user.click(dialog.getByRole("button", { name: "Add phone" }));
    expect(await screen.findByRole("dialog", { name: "Add phone" })).toBeInTheDocument();
  });

  it("removes a method after the password", async () => {
    let sent: object | undefined;
    const method = { id: APP.id, name: "Authenticator app", createdAt: "2026-12-01T10:00:00.000Z" };
    const { user } = openSecurity({ totp: [method], recoveryCodesLeft: 8 }, {
      [`DELETE /account/two-factor/${APP.id}`]: (body) => ((sent = body), { status: 204 }),
    });
    await user.click((await card()).getByRole("button", { name: "Manage" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Authenticator app" }));
    await user.click(dialog.getByRole("button", { name: "Remove Authenticator app" }));
    await user.type(dialog.getByLabelText("Current password"), "right");
    await user.click(dialog.getByRole("button", { name: "Remove method" }));
    await waitFor(() => expect(sent).toEqual({ currentPassword: "right" }));
  });

  it("shows how many codes are left, never the codes, and makes new ones", async () => {
    const method = { id: APP.id, name: "Authenticator app", createdAt: "2026-12-01T10:00:00.000Z" };
    const { user } = openSecurity({ totp: [method], recoveryCodesLeft: 8 }, {
      "POST /account/recovery-codes": () => ({ body: { recoveryCodes: CODES } }),
    });
    await user.click((await card()).getByRole("button", { name: "View codes" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Recovery codes" }));
    expect(dialog.getByText(/8 of 10/)).toBeInTheDocument();
    expect(dialog.queryByRole("listitem")).not.toBeInTheDocument();
    await user.type(dialog.getByLabelText("Current password"), "right");
    await user.click(dialog.getByRole("button", { name: "Create new codes" }));
    expect(await screen.findByRole("dialog", { name: "Save your recovery codes" })).toBeInTheDocument();
  });

  it("goes to the second step when the session lost it, and comes back", async () => {
    let lost = true;
    const { user, router } = openSecurity({}, {
      "GET /account/security": () =>
        lost ? { status: 401, body: { code: "second_step_required" } } : { body: security({}) },
      "GET /auth/second-step": () => ({ body: step() }),
      "POST /auth/second-step/challenge": () => ({ body: { challengeId: "c" } }),
      "POST /auth/second-step/verify": () => ((lost = false), { body: { user: me } }),
    });
    await user.type(await screen.findByLabelText("Verification code"), "123456");
    await user.click(screen.getByRole("button", { name: "Verify" }));
    await card();
    expect(router.state.location.pathname).toBe("/account/security");
  });

  it("shows a pending removal and cancels it (FR-080)", async () => {
    const { user, calls } = openSecurity(
      { totp: [{ id: APP.id, name: "a", createdAt: "2026-12-01T10:00:00.000Z" }], removalAt: "2026-12-31T10:00:00.000Z" },
      { "DELETE /account/two-factor-removal": () => ({ status: 204 }) },
    );
    expect((await card()).getByText(/will be removed on December 31, 2026/)).toBeInTheDocument();
    await user.click((await card()).getByRole("button", { name: "Cancel removal" }));
    await waitFor(() => expect(calls).toContain("DELETE /account/two-factor-removal"));
  });
});

describe("the links of the removal emails", () => {
  it("confirms and shows the date", async () => {
    mockApi({
      "GET /auth/me": signedOut,
      "POST /auth/two-factor-removal/confirm": () => ({ body: { removeAt: "2026-12-31T10:00:00.000Z" } }),
    });
    renderAt("/two-factor-removal?token=abc");
    expect(await screen.findByText(/December 31, 2026/)).toBeInTheDocument();
  });

  it("cancels, and says when a link no longer works", async () => {
    mockApi({
      "GET /auth/me": signedOut,
      "POST /auth/two-factor-removal/cancel": () => ({ status: 400, body: { code: "link_expired" } }),
    });
    renderAt("/two-factor-removal/cancel?token=abc");
    expect(await screen.findByRole("heading", { name: "This link has expired" })).toBeInTheDocument();
  });
});
