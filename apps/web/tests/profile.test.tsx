import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, renderAt } from "./helpers";

const me = { id: "u", email: "coach@example.com", handle: "coach", displayName: null, pictureUrl: null };
const saved = {
  handle: "coach",
  handleChangeableAt: null,
  displayName: "Coach Rivera",
  bio: "Lifts.",
  pictureUrl: null,
  showReviews: true,
  featurePrograms: true,
  acceptTrainees: false,
};

function open(profile: object = saved, put: () => { status?: number; body?: unknown } = () => ({ body: { profile } })) {
  const calls = mockApi({
    "GET /auth/me": () => ({ body: { user: me } }),
    "GET /account/profile": () => ({ body: { profile } }),
    "PUT /account/profile": put,
    "GET /programs": () => ({ body: [] }),
    "GET /coaching/trainees": () => ({ body: { isCoach: false, counts: {}, requests: [], trainees: [] } }),
  });
  return { calls, ...renderAt("/account/profile") };
}

const field = (name: string) => screen.findByRole("textbox", { name });
const button = (name: string) => screen.getByRole("button", { name });
const file = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type });

describe("profile settings", () => {
  it("shows the saved values, with nothing to save yet", async () => {
    open();
    expect(await field("Handle")).toHaveValue("@coach");
    expect(await field("Display name")).toHaveValue("Coach Rivera");
    expect(screen.getByText("6 / 160")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View public profile" })).toHaveAttribute("href", "/@coach");
    expect(button("Save changes")).toBeDisabled();
    expect(button("Cancel")).toBeDisabled();
  });

  it("restores everything on Cancel, the picture included", async () => {
    const { user } = open({ ...saved, pictureUrl: "/api/uploads/profiles/u/a.png" });
    await user.type(await field("Bio"), " More.");
    expect(screen.getByText("12 / 160")).toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: "Accept new trainees" }));
    await user.click(button("Remove"));
    expect(document.querySelector("[data-slot=card-profile] img")).toBeNull();
    await user.click(button("Cancel"));
    expect(await field("Bio")).toHaveValue("Lifts.");
    expect(screen.getByRole("switch", { name: "Accept new trainees" })).not.toBeChecked();
    expect(document.querySelector("[data-slot=card-profile] img")).toHaveAttribute("src", "/api/uploads/profiles/u/a.png");
  });

  it.each([
    ["a GIF", file("a.gif", "image/gif"), "Choose a PNG or JPG picture."],
    ["over 5 MB", file("a.png", "image/png", 5 * 1024 * 1024 + 1), "The picture must be 5 MB or smaller."],
  ])("refuses %s as soon as it is chosen", async (_, chosen, reason) => {
    open();
    await field("Handle");
    fireEvent.change(screen.getByLabelText("Profile picture file"), { target: { files: [chosen] } });
    expect(await screen.findByText(reason)).toBeInTheDocument();
  });

  it("checks a new handle before sending it", async () => {
    const { user, calls } = open();
    const handle = await field("Handle");
    await user.clear(handle);
    await user.type(handle, "a b");
    await user.click(button("Save changes"));
    expect(screen.getByText(/Use 3 to 30 letters/)).toBeInTheDocument();
    expect(calls).not.toContain("PUT /account/profile");
  });

  it("shows the server's error on its field", async () => {
    const { user } = open(saved, () => ({
      status: 409,
      body: { message: "This handle is taken.", fieldErrors: { handle: ["This handle is taken."] } },
    }));
    const handle = await field("Handle");
    await user.clear(handle);
    await user.type(handle, "other");
    await user.click(button("Save changes"));
    expect(await screen.findByText("This handle is taken.")).toBeInTheDocument();
    expect(handle).toHaveAttribute("aria-invalid", "true");
  });

  it("says when a locked handle can change", async () => {
    open({ ...saved, handleChangeableAt: "2027-01-19T12:00:00.000Z" });
    expect(await field("Handle")).toHaveAttribute("readonly");
    expect(screen.getByText(/You can change your handle again on January 19, 2027\./)).toBeInTheDocument();
  });

  it("warns before leaving with changes", async () => {
    const { user, router } = open();
    await user.type(await field("Bio"), "!");
    const rail = screen.getAllByRole("navigation", { name: "Account" })[0]!;
    await user.click(within(rail).getByRole("link", { name: "Security" }));
    expect(await screen.findByText("Unsaved changes")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/account/profile");
  });

  it("changes the session bar after saving", async () => {
    const after = { ...saved, handle: "rivera" };
    const { user } = open(saved, () => ({ body: { profile: after } }));
    const handle = await field("Handle");
    await user.clear(handle);
    await user.type(handle, "rivera");
    await user.click(button("Save changes"));
    await waitFor(() =>
      expect(screen.getAllByRole("link", { name: "Account settings, @rivera" }).length).toBeGreaterThan(0),
    );
    expect(button("Save changes")).toBeDisabled();
  });

  it("replaces the loading blocks with the error", async () => {
    mockApi({
      "GET /auth/me": () => ({ body: { user: me } }),
      "GET /account/profile": () => ({ status: 500, body: {} }),
    });
    renderAt("/account/profile");
    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toBeInTheDocument();
    expect(document.querySelector("[data-slot=skeleton]")).toBeNull();
  });
});
