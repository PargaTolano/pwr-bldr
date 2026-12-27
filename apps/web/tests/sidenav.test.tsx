import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, PID, program, renderAt, session } from "./helpers";

const coach = (isCoach: boolean) => ({
  "GET /auth/me": () => ({
    body: { user: { id: "u", email: "coach@example.com", handle: "coach", displayName: null, pictureUrl: null } },
  }),
  "GET /programs": () => ({ body: [] }),
  "GET /coaching/trainees": () => ({
    body: { isCoach, counts: { all: 0, thisWeek: 0, inactive: 0 }, requests: [], trainees: [] },
  }),
  "GET /progress/exercises": () => ({ body: { exercises: [] } }),
  "POST /auth/logout": () => ({ status: 204 }),
});

const rail = async () => (await screen.findAllByRole("navigation", { name: "Main" }))[0]!;

describe("sidenav links", () => {
  it("always shows Programs and Progress, and Trainees only for coaches", async () => {
    mockApi(coach(false));
    renderAt("/programs");
    await within(await rail()).findByRole("link", { name: "Programs" });
    expect(within(await rail()).getByRole("link", { name: "Progress" })).toBeInTheDocument();
    expect(within(await rail()).queryByRole("link", { name: "Trainees" })).toBeNull();
  });

  it("shows Trainees for a coach", async () => {
    mockApi(coach(true));
    renderAt("/programs");
    expect(await within(await rail()).findByRole("link", { name: "Trainees" })).toBeInTheDocument();
  });

  it("shows Trainees for coaching requests without trainees (009 FR-066)", async () => {
    mockApi({
      ...coach(false),
      "GET /coaching/trainees": () => ({
        body: { ...(coach(false)["GET /coaching/trainees"]().body as object), requests: [{ id: "r", handle: "ana", createdAt: "2026-12-18T12:00:00.000Z" }] },
      }),
    });
    renderAt("/programs");
    expect(await within(await rail()).findByRole("link", { name: "Trainees" })).toBeInTheDocument();
  });

  it("highlights the current section, including its sub-pages", async () => {
    mockApi({
      ...coach(true),
      [`GET /programs/${PID}`]: () => ({ body: program() }),
    });
    renderAt(`/programs/${PID}`);
    const programs = await within(await rail()).findByRole("link", { name: "Programs" });
    expect(programs).toHaveAttribute("aria-current", "page");
    expect(programs).toHaveClass("bg-surface-raised", "text-text");
    expect(within(await rail()).getByRole("link", { name: "Progress" })).not.toHaveAttribute("aria-current");
  });

  it("keeps Trainees highlighted on a trainee's page", async () => {
    mockApi({
      ...coach(true),
      "GET /coaching/trainees/00000000-0000-4000-8000-000000000009/progress/exercises": () => ({
        status: 404,
        body: { message: "Trainee not found." },
      }),
    });
    renderAt("/trainees/00000000-0000-4000-8000-000000000009");
    const link = await within(await rail()).findByRole("link", { name: "Trainees" });
    expect(link).toHaveAttribute("aria-current", "page");
  });
});

describe("session bar", () => {
  it("shows the initials, handle and email", async () => {
    mockApi(coach(false));
    renderAt("/programs");
    const bar = await screen.findAllByText("@coach");
    expect(bar.length).toBeGreaterThan(0);
    expect(screen.getAllByText("coach@example.com").length).toBeGreaterThan(0);
    expect(screen.getAllByText("CO")[0]).toHaveClass("bg-secondary", "text-text");
  });

  it("logs out and goes to the login page", async () => {
    const calls = mockApi(coach(false));
    const { user, router } = renderAt("/programs");
    await within(await rail()).findByRole("link", { name: "Programs" });
    await user.click(within(await rail()).getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(calls).toContain("POST /auth/logout"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });

  it("asks first when there are unsaved changes", async () => {
    const calls = mockApi({ ...coach(false), [`GET /programs/${PID}`]: () => ({ body: program() }) });
    const { user } = renderAt(`/programs/${PID}`);
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("textbox", { name: "Program name" }));
    await user.type(screen.getByRole("textbox", { name: "Program name" }), "X");
    await user.click(within(await rail()).getByRole("button", { name: "Log out" }));
    expect(await screen.findByText("Unsaved changes")).toBeInTheDocument();
    expect(calls).not.toContain("POST /auth/logout");
    await user.click(screen.getByRole("button", { name: "Log out anyway" }));
    await waitFor(() => expect(calls).toContain("POST /auth/logout"));
  });
});

describe("drawer (below 768 px)", () => {
  it("opens from the menu button, shows the links and closes on Escape with focus back on the button", async () => {
    mockApi(coach(false));
    const { user } = renderAt("/programs");
    const menu = await screen.findByRole("button", { name: "Open navigation" });
    await user.click(menu);
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByRole("link", { name: "Progress" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(menu).toHaveFocus();
  });

  it("closes on a scrim click", async () => {
    mockApi(coach(false));
    const { user } = renderAt("/programs");
    await user.click(await screen.findByRole("button", { name: "Open navigation" }));
    await screen.findByRole("dialog");
    fireEvent.pointerDown(document.querySelector("[data-slot=nav-scrim]")!);
    fireEvent.click(document.querySelector("[data-slot=nav-scrim]")!);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("closes on navigation", async () => {
    mockApi(coach(false));
    const { user, router } = renderAt("/programs");
    await user.click(await screen.findByRole("button", { name: "Open navigation" }));
    const drawer = await screen.findByRole("dialog");
    await user.click(within(drawer).getByRole("link", { name: "Progress" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/progress"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("names the section in the mobile top bar", async () => {
    mockApi(coach(false));
    renderAt("/progress");
    const bar = await screen.findByRole("banner");
    expect(within(bar).getByText("Progress")).toHaveAttribute("title", "Progress");
  });
});

describe("signed-out pages", () => {
  it("have no sidenav", async () => {
    mockApi({ "GET /auth/me": () => ({ status: 401, body: { message: "no" } }) });
    renderAt("/login");
    await screen.findByRole("heading", { name: /log in|sign in/i });
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Open navigation" })).toBeNull();
  });
});

describe("account settings navigation", () => {
  const account = {
    ...coach(false),
    "GET /account/profile": () => ({ status: 500, body: {} }),
  };
  const accountRail = async () => (await screen.findAllByRole("navigation", { name: "Account" }))[0]!;

  it("opens from the profile row of the session bar, on Profile", async () => {
    mockApi(account);
    const { user, router } = renderAt("/programs");
    // The rail is there while the session is checked; the profile row follows with the user.
    await user.click(await within(await rail()).findByRole("link", { name: "Account settings, @coach" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/account/profile"));
    expect(within(await accountRail()).getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
    expect(within(await accountRail()).getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });

  it("goes back to the program list", async () => {
    mockApi(account);
    const { user, router } = renderAt("/account");
    await user.click(within(await accountRail()).getByRole("link", { name: "Back to app" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/programs"));
  });

  it("has Profile and Security tabs and the account drawer on mobile", async () => {
    mockApi(account);
    const { user, router } = renderAt("/account/profile");
    const bar = await screen.findByRole("banner");
    expect(within(bar).getByText("Account")).toBeInTheDocument();
    await user.click(within(bar).getByRole("button", { name: "Open navigation" }));
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByRole("link", { name: "Back to app" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    const tabs = screen.getByRole("navigation", { name: "Account sections" });
    await user.click(within(tabs).getByRole("link", { name: "Security" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/account/security"));
    expect(within(tabs.isConnected ? tabs : screen.getByRole("navigation", { name: "Account sections" }))
      .getByRole("link", { name: "Security" })).toHaveAttribute("aria-current", "page");
  });
});
