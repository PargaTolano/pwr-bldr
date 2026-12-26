import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi, openEditor, PID, program, renderAt } from "./helpers";

const me = { id: "u", email: "coach@example.com", handle: "coach", displayName: null, pictureUrl: null };
const none = { totp: [], sms: [], webauthn: [], recoveryCodesLeft: null, removalAt: null };
const emailUser = {
  email: me.email,
  phone: "+1 (•••) •••-4821",
  methods: {
    email: { primary: true, set: true, changedAt: null as string | null },
    google: { primary: false, linked: false, email: null as string | null },
  },
  twoFactor: none,
};
const googleUser = {
  ...emailUser,
  phone: null,
  methods: {
    email: { primary: false, set: false, changedAt: null },
    google: { primary: true, linked: true, email: "coach@gmail.com" },
  },
};
const PASSWORD = "a-brand-new-password-1";
afterEach(() => vi.restoreAllMocks());

type Handlers = Parameters<typeof mockApi>[0];
function open(security: object = emailUser, handlers: Handlers = {}, google = true, path = "/account/security") {
  const calls = mockApi({
    "GET /auth/me": () => ({ body: { user: me } }),
    "GET /auth/config": () => ({ body: { google, sms: true } }),
    "GET /account/security": () => ({ body: security }),
    ...handlers,
  });
  return { calls, ...renderAt(path) };
}

const card = async () => within(await screen.findByRole("region", { name: "Sign-in methods" }));
const popup = () => vi.spyOn(window, "open").mockReturnValue({} as Window);
/** What the popup's last page says to the page that opened it. */
const popupDone = (message: object = {}) => {
  const channel = new BroadcastChannel("pwr-google");
  channel.postMessage(message);
  channel.close();
};

describe("security settings", () => {
  it("shows each method with its status, and no date when it is unknown (FR-044, FR-045)", async () => {
    open();
    const methods = await card();
    expect(await methods.findByText("Primary")).toBeInTheDocument();
    expect(methods.getByText("Your registration method.")).toBeInTheDocument();
    expect(methods.getByText("Not linked")).toBeInTheDocument();
    expect(methods.getByRole("button", { name: "Change password" })).toBeInTheDocument();
    expect(methods.getByRole("button", { name: "Link Google" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Contact details" })).toHaveTextContent("+1 (•••) •••-4821");
    expect(screen.getByRole("region", { name: "Two-factor authentication" })).toHaveTextContent("Authenticator app");
    expect(screen.getByRole("region", { name: "Danger zone" })).toHaveTextContent(
      "Close your account and hide your profile and reviews. Trainees keep their programs, and your public programs stay on the Hub.",
    );
  });

  it("shows when the password was last changed", async () => {
    const changedAt = new Date(Date.now() - 80 * 24 * 60 * 60_000).toISOString();
    open({ ...emailUser, methods: { ...emailUser.methods, email: { primary: true, set: true, changedAt } } });
    expect(await screen.findByText("Your registration method. Password last changed 3 months ago.")).toBeInTheDocument();
  });

  it("explains a missing Google, without offering it", async () => {
    open(emailUser, {}, false);
    const methods = await card();
    expect(await methods.findByRole("button", { name: "Link Google" })).toHaveAccessibleDescription(
      "Google sign-in is not available on this server.",
    );
  });

  it("does not let the last method be removed (FR-048)", async () => {
    open(googleUser);
    const methods = await card();
    const unlink = await methods.findByRole("button", { name: "Unlink Google" });
    expect(unlink).toHaveAttribute("aria-disabled", "true");
    expect(unlink).toHaveAccessibleDescription("You need at least one way to sign in.");
    expect(methods.getByRole("button", { name: "Set password" })).toBeInTheDocument();
  });

  it("changes the password, saying that other devices are signed out", async () => {
    let sent: object | undefined;
    const { user } = open(emailUser, {
      "PUT /account/password": (body) => {
        sent = body;
        return body.currentPassword === "right"
          ? { status: 204 }
          : { status: 400, body: { fieldErrors: { currentPassword: ["That password is not right."] } } };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Change password" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Change password" }));
    expect(dialog.getByText("All your other devices will be signed out.")).toBeInTheDocument();
    await user.type(dialog.getByLabelText("Current password"), "wrong");
    await user.type(dialog.getByLabelText("New password"), PASSWORD);
    await user.type(dialog.getByLabelText("Confirm new password"), PASSWORD);
    await user.click(dialog.getByRole("button", { name: "Change password" }));
    expect(await dialog.findByText("That password is not right.")).toBeInTheDocument();
    await user.clear(dialog.getByLabelText("Current password"));
    await user.type(dialog.getByLabelText("Current password"), "right");
    await user.click(dialog.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual({ currentPassword: "right", password: PASSWORD });
  });

  it("sets a first password after confirming with Google", async () => {
    const opened = popup();
    const { user, calls } = open(googleUser, { "PUT /account/password": () => ({ status: 204 }) });
    await user.click(await screen.findByRole("button", { name: "Set password" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Set a password" }));
    expect(dialog.getByRole("button", { name: "Set password" })).toBeDisabled();
    await user.click(dialog.getByRole("button", { name: "Confirm with Google" }));
    expect(opened.mock.calls[0]![0]).toBe(
      "/api/auth/google?purpose=confirm&action=password&returnTo=%2Faccount%2Fsecurity&popup=1",
    );
    popupDone();
    expect(await dialog.findByText("Confirmed with Google")).toBeInTheDocument();
    await user.type(dialog.getByLabelText("New password"), PASSWORD);
    await user.type(dialog.getByLabelText("Confirm new password"), PASSWORD);
    await user.click(dialog.getByRole("button", { name: "Set password" }));
    await waitFor(() => expect(calls).toContain("PUT /account/password"));
  });

  it("unlinks Google after the current password", async () => {
    const linked = {
      ...emailUser,
      methods: { ...emailUser.methods, google: { primary: false, linked: true, email: "coach@gmail.com" } },
    };
    let sent: object | undefined;
    const { user } = open(linked, {
      "DELETE /account/google": (body) => {
        sent = body;
        return { status: 204 };
      },
    });
    expect(await screen.findByText("Signed in as coach@gmail.com.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Unlink Google" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Unlink Google" }));
    await user.type(dialog.getByLabelText("Current password"), "right");
    await user.click(dialog.getByRole("button", { name: "Unlink Google" }));
    await waitFor(() => expect(sent).toEqual({ currentPassword: "right" }));
  });

  it("asks for the password before going to Google to link (FR-087)", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    let sent: object | undefined;
    const { user } = open(emailUser, {
      "POST /account/google": (body) => {
        sent = body;
        return { body: { url: "https://accounts.google.com/x" } };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Link Google" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Link Google" }));
    await user.type(dialog.getByLabelText("Current password"), "right");
    await user.click(dialog.getByRole("button", { name: "Continue to Google" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://accounts.google.com/x"));
    expect(sent).toEqual({ currentPassword: "right" });
  });

  it("says why linking failed", async () => {
    open(emailUser, {}, true, "/account/security?error=already_linked");
    expect(await screen.findByRole("alert")).toHaveTextContent("That Google account is already linked to another user.");
  });
});

describe("contact details (US6)", () => {
  const dialogOf = async (name: string) => within(await screen.findByRole("dialog", { name }));

  it("changes the email with the password, then the code", async () => {
    const sent: object[] = [];
    let email = me.email;
    const { user } = open(emailUser, {
      "GET /account/security": () => ({ body: { ...emailUser, email } }),
      "POST /account/email": (body) => {
        sent.push(body);
        return body.email === "taken@example.com"
          ? { status: 409, body: { message: "x", fieldErrors: { email: ["This email is already in use."] } } }
          : { status: 202, body: { resendAt: new Date(Date.now() + 60_000).toISOString() } };
      },
      "POST /account/email/verify": (body) => {
        if (body.code !== "123456") {
          return { status: 400, body: { code: "link_expired", fieldErrors: { code: ["That code is not right."] } } };
        }
        email = body.email as string;
        return { status: 204 };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Change email" }));
    const dialog = await dialogOf("Change email");
    await user.type(dialog.getByLabelText("Current password"), "right");
    await user.type(dialog.getByLabelText("New email"), "taken@example.com");
    await user.click(dialog.getByRole("button", { name: "Send code" }));
    expect(await dialog.findByText("This email is already in use.")).toBeInTheDocument();
    await user.clear(dialog.getByLabelText("New email"));
    await user.type(dialog.getByLabelText("New email"), "new@example.com");
    await user.click(dialog.getByRole("button", { name: "Send code" }));
    expect(await dialog.findByText(/code we sent to new@example.com/)).toBeInTheDocument();
    expect(dialog.getByText(/Resend code in/)).toBeInTheDocument();
    await user.type(dialog.getByLabelText("Verification code"), "000000");
    await user.click(dialog.getByRole("button", { name: "Verify" }));
    expect(await dialog.findByText("That code is not right.")).toBeInTheDocument();
    await user.clear(dialog.getByLabelText("Verification code"));
    await user.type(dialog.getByLabelText("Verification code"), "123456");
    await user.click(dialog.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent.at(-1)).toEqual({ email: "new@example.com", currentPassword: "right" });
    expect(await screen.findByText("new@example.com")).toBeInTheDocument();
  });

  it("adds a phone number", async () => {
    const sent: object[] = [];
    const { user } = open({ ...emailUser, phone: null }, {
      "POST /account/phone": (body) => {
        sent.push(body);
        return { status: 202, body: { resendAt: new Date(Date.now() + 60_000).toISOString() } };
      },
      "POST /account/phone/verify": (body) => {
        sent.push(body);
        return { status: 204 };
      },
    });
    await user.click(await screen.findByRole("button", { name: "Add phone" }));
    const dialog = await dialogOf("Add phone");
    await user.type(dialog.getByLabelText("Current password"), "right");
    await user.type(dialog.getByLabelText("Phone number"), "555");
    await user.click(dialog.getByRole("button", { name: "Send code" }));
    expect(await dialog.findByText("Enter a phone number with its country code, such as +1.")).toBeInTheDocument();
    await user.clear(dialog.getByLabelText("Phone number"));
    await user.type(dialog.getByLabelText("Phone number"), "+1 415 555 0132");
    await user.click(dialog.getByRole("button", { name: "Send code" }));
    await user.type(await dialog.findByLabelText("Verification code"), "123456");
    await user.click(dialog.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual([
      { phone: "+14155550132", currentPassword: "right" },
      { phone: "+14155550132", code: "123456" },
    ]);
  });

  it("lets a Google user confirm with Google first", async () => {
    popup();
    const { user, calls } = open(googleUser, {
      "POST /account/email": () => ({ status: 202, body: { resendAt: new Date().toISOString() } }),
    });
    await user.click(await screen.findByRole("button", { name: "Change email" }));
    const dialog = await dialogOf("Change email");
    await user.type(dialog.getByLabelText("New email"), "new@example.com");
    expect(dialog.getByRole("button", { name: "Send code" })).toBeDisabled();
    await user.click(dialog.getByRole("button", { name: "Confirm with Google" }));
    popupDone();
    expect(await dialog.findByText("Confirmed with Google")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Send code" }));
    expect(await dialog.findByText(/Resend code in/)).toBeInTheDocument();
    // A minute later. The confirmation works once, so a new code starts over.
    const later = Date.now() + 61_000;
    vi.spyOn(Date, "now").mockReturnValue(later);
    await user.click(await dialog.findByRole("button", { name: "Resend code" }, { timeout: 3000 }));
    expect(await dialog.findByRole("button", { name: "Confirm with Google" })).toBeInTheDocument();
    expect(calls.filter((c) => c === "POST /account/email")).toHaveLength(1);
  });

  it("explains missing text messages", async () => {
    open(emailUser, { "GET /auth/config": () => ({ body: { google: true, sms: false } }) });
    expect(await screen.findByRole("button", { name: "Change phone" })).toHaveAccessibleDescription(
      "Text messages are not available on this server.",
    );
  });
});

describe("deleting the account (US8)", () => {
  const dialogOf = async () => within(await screen.findByRole("dialog", { name: "Delete account" }));
  const openDialog = async (user: ReturnType<typeof open>["user"]) => {
    await user.click(await screen.findByRole("button", { name: "Delete account" }));
    return dialogOf();
  };

  it("explains the result, asks for the password and goes to login", async () => {
    const shown = vi.spyOn(toast, "success");
    let sent: object | undefined;
    const { user, router } = open(emailUser, {
      "DELETE /account": (body) => {
        sent = body;
        return body.currentPassword === "right"
          ? { status: 204 }
          : { status: 400, body: { fieldErrors: { currentPassword: ["That password is not right."] } } };
      },
    });
    const dialog = await openDialog(user);
    expect(dialog.getByText(/signed out on every device/)).toBeInTheDocument();
    const confirm = dialog.getByRole("button", { name: "Delete account" });
    expect(confirm).toBeDisabled();
    await user.type(await dialog.findByLabelText("Current password"), "wrong");
    await user.click(confirm);
    expect(await dialog.findByText("That password is not right.")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/account/security");
    await user.clear(dialog.getByLabelText("Current password"));
    await user.type(dialog.getByLabelText("Current password"), "right");
    await user.click(confirm);
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(sent).toEqual({ currentPassword: "right" });
    expect(shown).toHaveBeenCalledWith("Your account was deleted.");
  });

  it("changes nothing on cancel", async () => {
    const { user, calls } = open();
    const dialog = await openDialog(user);
    await user.click(dialog.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(calls).not.toContain("DELETE /account");
  });

  it("asks a user without a password for Google, again when that ran out", async () => {
    const opened = popup();
    const { user } = open(googleUser, {
      "DELETE /account": () => ({ status: 403, body: { code: "confirm_identity", message: "x" } }),
    });
    const dialog = await openDialog(user);
    await user.click(await dialog.findByRole("button", { name: "Confirm with Google" }));
    expect(opened.mock.calls[0]![0]).toContain("action=delete-account");
    popupDone();
    expect(await dialog.findByText("Confirmed with Google")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Delete account" }));
    expect(await dialog.findByRole("button", { name: "Confirm with Google" })).toBeInTheDocument();
    expect(dialog.getByRole("alert")).toHaveTextContent("Confirm it is you to continue.");
  });

  it("is drawn before the settings arrive, and the open dialog then goes on", async () => {
    let answer!: (response: Response) => void;
    const { user } = open();
    const mocked = fetch;
    vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
      url === "/api/account/security" ? new Promise<Response>((resolve) => (answer = resolve)) : mocked(url, init),
    );
    const dialog = await openDialog(user);
    expect(screen.queryByRole("region", { name: "Sign-in methods", hidden: true })).not.toBeInTheDocument();
    expect(dialog.queryByLabelText("Current password")).not.toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Delete account" })).toBeDisabled();
    answer(new Response(JSON.stringify(emailUser)));
    expect(await dialog.findByLabelText("Current password")).toBeInTheDocument();
  });

  it("stays available when the settings cannot be loaded", async () => {
    open(emailUser, { "GET /account/security": () => ({ status: 400, body: { message: "Broken." } }) });
    expect(await screen.findByText("Broken.")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Danger zone" })).toBeInTheDocument();
  });
});

describe("Google on the signed-out screens", () => {
  const signedOut = (google: boolean): Handlers => ({
    "GET /auth/me": () => ({ status: 401, body: {} }),
    "GET /auth/config": () => ({ body: { google, sms: false } }),
  });

  it.each(["/login", "/signup"])("offers it on %s as a full page", async (path) => {
    mockApi(signedOut(true));
    renderAt(path);
    expect(await screen.findByRole("link", { name: "Continue with Google" })).toHaveAttribute(
      "href",
      `/api/auth/google?purpose=login&returnTo=${encodeURIComponent(path)}`,
    );
  });

  it("says why Google did not sign the person in (FR-049)", async () => {
    mockApi(signedOut(true));
    renderAt("/login?error=use_password");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This email already has an account. Log in with your password, then link Google in Security.",
    );
  });

  it("tells the opening page how the popup ended, and closes", async () => {
    mockApi({});
    const close = vi.spyOn(window, "close").mockImplementation(() => {});
    const channel = new BroadcastChannel("pwr-google");
    const message = new Promise((resolve) => (channel.onmessage = (event) => resolve(event.data)));
    renderAt("/auth/popup?error=cancelled");
    expect(await message).toEqual({ error: "cancelled" });
    expect(close).toHaveBeenCalled();
    channel.close();
  });
});

describe("signing in again while editing (FR-029)", () => {
  it("uses a Google popup inside the dialog and keeps the draft", async () => {
    let signedIn = true;
    const opened = popup();
    const { user, calls } = await openEditor(program(), {
      "GET /auth/config": () => ({ body: { google: true, sms: false } }),
      [`PUT /programs/${PID}/content`]: (body) =>
        signedIn ? { body: body.program } : { status: 401, body: { message: "x" } },
    });
    signedIn = false;
    await user.click(screen.getByRole("button", { name: "Add week" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Log in to save" }));
    await user.click(dialog.getByRole("button", { name: "Continue with Google" }));
    expect(opened.mock.calls[0]![0]).toContain("purpose=login");
    expect(opened.mock.calls[0]![0]).toContain("popup=1");
    expect(screen.getByText("Week 2")).toBeInTheDocument();
    signedIn = true;
    popupDone();
    await waitFor(() => expect(calls.filter((c) => c === `PUT /programs/${PID}/content`)).toHaveLength(2));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
