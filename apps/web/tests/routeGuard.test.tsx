import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, renderAt, session } from "./helpers";

const loggedOut = {
  "GET /auth/me": () => ({ status: 401, body: { message: "Please log in to continue." } }),
};

describe("route guard", () => {
  it.each(["/programs", "/programs/abc", "/nowhere"])("sends %s to login without a session", async (path) => {
    mockApi(loggedOut);
    const { router } = renderAt(path);
    await screen.findByRole("heading", { name: "Log in" });
    expect(router.state.location.pathname).toBe("/login");
  });

  it.each(["/login", "/signup"])("sends %s to the list with a session", async (path) => {
    mockApi(session);
    const { router } = renderAt(path);
    await waitFor(() => expect(router.state.location.pathname).toBe("/programs"));
  });

  const signUp = async (user: ReturnType<typeof renderAt>["user"], password = "test-password-123") => {
    await user.type(await screen.findByLabelText("Email"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), password);
    await user.click(screen.getByRole("button", { name: "Sign up" }));
  };

  it("shows the server message for a taken email", async () => {
    mockApi({ ...loggedOut, "POST /auth/register": () => ({ status: 409, body: { message: "This email is already in use." } }) });
    const { user } = renderAt("/signup");
    await signUp(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("This email is already in use.");
  });

  it("leads to Check your email, with a countdown before the next link", async () => {
    mockApi({
      ...loggedOut,
      "POST /auth/register": () => ({
        status: 202,
        body: { email: "a@example.com", resendAt: new Date(Date.now() + 60_000).toISOString() },
      }),
    });
    const { user, router } = renderAt("/signup");
    await signUp(user);
    await screen.findByRole("heading", { name: "Check your email" });
    expect(router.state.location.pathname).toBe("/check-email");
    expect(screen.getByRole("button", { name: "Send a new link" })).toBeDisabled();
    expect(screen.getByText(/You can send another in \d+ s\./)).toBeInTheDocument();
  });

  it("shows which password rules are met, and a breached password under the field", async () => {
    mockApi({
      ...loggedOut,
      "POST /auth/register": () => ({
        status: 400,
        body: { message: "Please check the highlighted fields.", fieldErrors: { password: ["Found in a breach."] } },
      }),
    });
    const { user } = renderAt("/signup");
    const rules = await screen.findByRole("list", { name: "Password requirements" });
    await user.type(screen.getByLabelText("Password"), "abcdefghijkl");
    expect(rules).toHaveTextContent("At least 12 characters: met");
    expect(rules).toHaveTextContent("Contains a number or symbol: not met yet");
    expect(rules).toHaveTextContent("Not found in known data breaches: not met yet");
    await user.type(screen.getByLabelText("Password"), "1");
    await user.type(screen.getByLabelText("Email"), "a@example.com");
    await user.click(screen.getByRole("button", { name: "Sign up" }));
    expect(await screen.findByText("Found in a breach.")).toBeInTheDocument();
  });

  it("draws Google disabled with a visible reason (FR-026)", async () => {
    mockApi({ ...loggedOut, "GET /auth/config": () => ({ body: { google: false, sms: false } }) });
    renderAt("/login");
    const google = await screen.findByRole("button", { name: "Continue with Google" });
    expect(google).toHaveAttribute("aria-disabled", "true");
    expect(google).toHaveAccessibleDescription("Google sign-in is not available on this server.");
  });

  it("offers a new link to someone who has not confirmed", async () => {
    const calls = mockApi({
      ...loggedOut,
      "POST /auth/login": () => ({ status: 403, body: { code: "email_not_confirmed", message: "x" } }),
      "POST /auth/register/resend": () => ({ status: 202, body: {} }),
    });
    const { user } = renderAt("/login");
    await user.type(await screen.findByLabelText("Email"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "test-password-123");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await user.click(await screen.findByRole("button", { name: "Send a new link" }));
    expect(await screen.findByText("A new link is on its way to your email.")).toBeInTheDocument();
    expect(calls).toContain("POST /auth/register/resend");
  });

  it("confirms from the link, once, and enters the app", async () => {
    let confirmed = false;
    const calls = mockApi({
      ...session,
      "GET /auth/me": () => (confirmed ? session["GET /auth/me"]!(undefined) : loggedOut["GET /auth/me"]()),
      "POST /auth/confirm": () => {
        confirmed = true;
        return { body: { user: { id: "u", email: "a@example.com", handle: "a" } } };
      },
    });
    const { router } = renderAt("/confirm-email?token=abc");
    await waitFor(() => expect(router.state.location.pathname).toBe("/programs"));
    expect(calls.filter((c) => c === "POST /auth/confirm")).toHaveLength(1);
  });

  it("says a used link has expired, and takes the token out of the address", async () => {
    mockApi({ ...loggedOut, "POST /auth/confirm": () => ({ status: 400, body: { code: "link_expired", message: "x" } }) });
    const { router } = renderAt("/confirm-email?token=used");
    await screen.findByRole("heading", { name: "This link has expired" });
    expect(router.state.location.search).toBe("");
    expect(screen.getByRole("button", { name: "Send a new link" })).toBeDisabled();
  });
});
