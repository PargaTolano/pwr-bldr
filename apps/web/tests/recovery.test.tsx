import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, renderAt } from "./helpers";

const NEUTRAL = "If an account matches, we sent instructions. Check your messages.";
const PASSWORD = "a-brand-new-password-1";
const me = { id: "u", email: "a@example.com", handle: "a", displayName: null, pictureUrl: null };

const signedOut = {
  "GET /auth/me": () => ({ status: 401, body: { message: "x" } }),
  "POST /auth/recovery": () => ({ status: 202, body: { resendAt: new Date(Date.now() + 60_000).toISOString() } }),
};
const link = {
  "POST /auth/recovery/open": () => ({
    body: { email: "a@example.com", expiresAt: new Date(Date.now() + 54 * 60_000).toISOString() },
  }),
};
const expiredAnswer = () => ({ status: 400, body: { code: "link_expired", message: "x" } });

async function request(to: string) {
  const view = renderAt("/forgot-password");
  await view.user.type(await screen.findByLabelText("Email or phone number"), to);
  await view.user.click(screen.getByRole("button", { name: "Send instructions" }));
  return view;
}

describe("asking for recovery", () => {
  it("is linked from the login screen", async () => {
    mockApi(signedOut);
    renderAt("/login");
    expect(await screen.findByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
  });

  it("shows the neutral text and a countdown by email", async () => {
    mockApi(signedOut);
    await request("a@example.com");
    expect(await screen.findByText(NEUTRAL)).toBeInTheDocument();
    expect(screen.getByText(/Send again in (1:00|0:\d\d)/)).toBeInTheDocument();
  });

  it("shows phone digits only when a number was typed", async () => {
    mockApi(signedOut);
    await request("+1 555 000 4821");
    expect(await screen.findByText(/we texted to \+1 \(•••\) •••-4821/)).toBeInTheDocument();
    expect(screen.getByText(/Resend code in/)).toBeInTheDocument();
  });

  it("asks the server to check what is typed", async () => {
    mockApi(signedOut);
    await request("hello");
    expect(await screen.findByText("Enter an email or a phone number with its country code, such as +1.")).toBeInTheDocument();
  });
});

describe("setting a new password", () => {
  async function fill(user: ReturnType<typeof renderAt>["user"], again = PASSWORD) {
    await user.type(await screen.findByLabelText("New password"), PASSWORD);
    await user.type(screen.getByLabelText("Confirm new password"), again);
    await user.click(screen.getByRole("button", { name: "Update password" }));
  }

  it("shows the time left and ends on the success screen with its actions", async () => {
    let signedIn = false;
    mockApi({
      ...signedOut,
      ...link,
      "GET /auth/me": () => (signedIn ? { body: { user: me } } : { status: 401, body: {} }),
      "POST /auth/recovery/password": () => ((signedIn = true), { body: { user: me } }),
    });
    const { user, router } = renderAt("/reset-password?token=abc");
    expect(await screen.findByText("Recovery link verified · expires in 54 min")).toBeInTheDocument();
    expect(screen.getByText("All your other devices will be signed out.")).toBeInTheDocument();
    expect(router.state.location.search).toBe("");
    await fill(user);
    expect(await screen.findByRole("heading", { name: "Password updated" })).toBeInTheDocument();
    expect(screen.getByText(/emailed a confirmation to a@example.com/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue to pwr-bldr" })).toHaveAttribute("href", "/programs");
    expect(screen.getByRole("link", { name: "Review security settings" })).toHaveAttribute("href", "/account/security");
  });

  it("does not send two different passwords", async () => {
    const calls = mockApi({ ...signedOut, ...link });
    const { user } = renderAt("/reset-password?token=abc");
    await fill(user, `${PASSWORD}x`);
    expect(await screen.findByText("The passwords do not match.")).toBeInTheDocument();
    expect(calls).not.toContain("POST /auth/recovery/password");
  });

  it("says a link has expired and sends a new one from there", async () => {
    mockApi({ ...signedOut, "POST /auth/recovery/open": expiredAnswer });
    const { user } = renderAt("/reset-password?token=used");
    expect(await screen.findByRole("heading", { name: "This link has expired" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Email or phone number"), "a@example.com");
    await user.click(screen.getByRole("button", { name: "Email me a new link" }));
    expect(await screen.findByText(NEUTRAL)).toBeInTheDocument();
  });

  it("takes the code and the password on one screen, showing a wrong code at its field", async () => {
    const bodies: unknown[] = [];
    mockApi({
      ...signedOut,
      "POST /auth/recovery/sms": (body) => {
        bodies.push(body);
        return { status: 400, body: { code: "link_expired", message: "x", fieldErrors: { code: ["That code is not right."] } } };
      },
    });
    const { user } = await request("+15550004821");
    await user.type(await screen.findByLabelText("Verification code"), "41 82-93");
    await user.type(screen.getByLabelText("New password"), PASSWORD);
    await user.type(screen.getByLabelText("Confirm new password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Verify & update password" }));
    expect(await screen.findByText("That code is not right.")).toBeInTheDocument();
    await waitFor(() => expect(bodies).toEqual([{ to: "+15550004821", code: "418293", password: PASSWORD }]));
  });
});
