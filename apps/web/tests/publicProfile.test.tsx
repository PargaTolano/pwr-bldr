import type { ProgramCardData, PublicProfile } from "@pwr-bldr/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi, renderAt, session, uid } from "./helpers";

type Handlers = Parameters<typeof mockApi>[0];

const card = (n: number): ProgramCardData => ({
  id: uid(500 + n), name: `Program ${n}`, description: "A plan", tags: [], average: 4.6, copies: 10, weeks: 8, daysPerWeek: 4,
});

const profile = (over: Partial<PublicProfile> = {}): PublicProfile => ({
  handle: "@coach",
  displayName: "Coach Rivera",
  pictureUrl: null,
  bio: "Strength coach.",
  joinedAt: "2025-03-14T12:00:00.000Z",
  publicPrograms: 12,
  coach: { activeTrainees: 12 },
  featured: [card(1), card(2)],
  reviews: null,
  viewer: { own: false, canRequest: false, requestId: null, canReview: false, reviewProgram: null, review: null },
  ...over,
});

function open(over: Partial<PublicProfile> = {}, handlers: Handlers = {}) {
  const calls = mockApi({ ...session, "GET /profiles/coach": () => ({ body: profile(over) }), ...handlers });
  return { ...renderAt("/@coach"), calls };
}

const header = async () => {
  await screen.findByRole("heading", { level: 1 });
  return within(document.querySelector<HTMLElement>('[data-slot="profile-header"]')!);
};

afterEach(() => vi.restoreAllMocks());

describe("public profile (009 US7)", () => {
  it("shows who this is", async () => {
    open();
    const head = await header();
    expect(head.getByRole("heading", { level: 1, name: "Coach Rivera" })).toBeInTheDocument();
    for (const text of ["@coach", "Coach", "Strength coach.", "12 active trainees", "12 public programs", "Joined Mar 2025"]) {
      expect(head.getByText(text)).toBeInTheDocument();
    }
    expect(within(document.querySelector<HTMLElement>('[data-slot="mobile-top-bar"]')!).getByText("@coach")).toBeInTheDocument();
  });

  it("uses the handle as title without a display name, and leaves out what a non-coach lacks", async () => {
    open({ displayName: null, bio: null, coach: null, publicPrograms: 1 });
    const head = await header();
    expect(head.getByRole("heading", { level: 1, name: "@coach" })).toBeInTheDocument();
    expect(head.getAllByText("@coach")).toHaveLength(1);
    expect(head.queryByText("Coach")).toBeNull();
    expect(head.queryByText(/active trainee/)).toBeNull();
    expect(head.getByText("1 public program")).toBeInTheDocument();
  });

  it("features programs without an author, and leads to all of them on the Hub", async () => {
    open();
    await header();
    const section = within(screen.getByRole("region", { name: "Featured programs" }));
    expect(section.getByText("Public on the Hub · most copied first")).toBeInTheDocument();
    expect(section.getByRole("link", { name: "Program 1" })).toHaveAttribute("href", `/programs/${uid(501)}`);
    expect(section.queryByText(/^by/)).toBeNull();
    expect(section.getByRole("link", { name: "See all 12 on the Hub" })).toHaveAttribute("href", "/hub?by=coach");
  });

  it.each([["switched off", null], ["empty", []]])("has no featured section when %s", async (_, featured) => {
    open({ featured });
    await header();
    expect(screen.queryByText("Featured programs")).toBeNull();
  });

  it("copies the link", async () => {
    const { user } = open();
    const said = vi.spyOn(toast, "success");
    const copy = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    await user.click((await header()).getByRole("button", { name: "Share profile" }));
    expect(copy).toHaveBeenCalledWith(`${window.location.origin}/@coach`);
    await waitFor(() => expect(said).toHaveBeenCalledWith("Profile link copied."));
  });

  it("says when there is no such profile", async () => {
    open({}, { "GET /profiles/coach": () => ({ status: 404, body: { message: "Profile not found." } }) });
    expect(await screen.findByRole("heading", { name: "Profile not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the Hub" })).toHaveAttribute("href", "/hub");
  });

  it("draws the section titles while the rest loads", async () => {
    mockApi(session);
    const mocked = globalThis.fetch;
    vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
      url.startsWith("/api/profiles") ? new Promise(() => {}) : mocked(url, init),
    );
    renderAt("/@coach");
    expect(await screen.findByRole("heading", { name: "Featured programs" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Coaching reviews" })).toBeInTheDocument();
    expect(document.querySelectorAll('main [data-slot="skeleton"]')).toHaveLength(12);
    expect(screen.queryByText(/See all/)).toBeNull();
  });

  it("opens handles with special characters, and sends other single paths to the programs", async () => {
    const calls = mockApi({ ...session, "GET /profiles/j%2Bo.x": () => ({ body: profile({ handle: "@j+o.x" }) }) });
    const { router } = renderAt("/@j%2Bo.x");
    await header();
    expect(calls).toContain("GET /profiles/j%2Bo.x");
    await router.navigate("/coach");
    await waitFor(() => expect(router.state.location.pathname).toBe("/programs"));
  });
});

describe("asking for coaching (009 US9)", () => {
  const viewer = profile().viewer;

  it("is offered only to those who can", async () => {
    open();
    expect((await header()).queryByRole("button", { name: "Request coaching" })).toBeNull();
  });

  it("sends the request, says so, and takes it back", async () => {
    let requestId: string | null = null;
    let sent: unknown;
    const { user, calls } = open({}, {
      "GET /profiles/coach": () => ({ body: profile({ viewer: { ...viewer, canRequest: !requestId, requestId } }) }),
      "POST /coaching/requests": (body) => ((sent = body), (requestId = uid(9)), { status: 201, body: { id: requestId } }),
      [`DELETE /coaching/requests/${uid(9)}`]: () => ((requestId = null), { status: 204 }),
    });
    await user.click((await header()).getByRole("button", { name: "Request coaching" }));
    const button = await screen.findByRole("button", { name: "Request sent" });
    expect(sent).toEqual({ handle: "coach" });
    await user.click(button);
    await user.click(await screen.findByRole("menuitem", { name: "Cancel request" }));
    expect(await screen.findByRole("button", { name: "Request coaching" })).toBeInTheDocument();
    expect(calls).toContain(`DELETE /coaching/requests/${uid(9)}`);
  });
});

describe("the page asked for before logging in (R13)", () => {
  const signedOut = { status: 401, body: { message: "x" } };
  const login = async (user: ReturnType<typeof renderAt>["user"]) => {
    await user.type(await screen.findByLabelText("Email"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "password-123456");
    await user.click(screen.getByRole("button", { name: "Log in" }));
  };
  const visitor = (handlers: Handlers = {}): Handlers => {
    let signedIn = false;
    return {
      ...session,
      "GET /auth/me": () => (signedIn ? session["GET /auth/me"]!(undefined) : signedOut),
      "GET /auth/config": () => ({ body: { google: true, sms: false } }),
      "POST /auth/login": () => ((signedIn = true), session["GET /auth/me"]!(undefined)),
      "GET /profiles/coach": () => ({ body: profile() }),
      ...handlers,
    };
  };

  it("is opened after login", async () => {
    mockApi(visitor());
    const { user, router } = renderAt("/@coach");
    await screen.findByRole("heading", { name: "Log in" });
    expect(router.state.location.pathname + router.state.location.search).toBe("/login?next=%2F%40coach");
    await login(user);
    await waitFor(() => expect(router.state.location.pathname).toBe("/@coach"));
  });

  it("is kept on the way to sign up, to Google and to the second step", async () => {
    mockApi(visitor({ "POST /auth/login": () => ({ body: { secondStep: { methods: [], recovery: false } } }) }));
    const { user, router } = renderAt("/login?next=%2F%40coach");
    expect(await screen.findByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/signup?next=%2F%40coach");
    const google = await screen.findByRole("link", { name: "Continue with Google" });
    expect(new URL(google.getAttribute("href")!, "http://x").searchParams.get("returnTo")).toBe("/login?next=%2F%40coach");
    await login(user);
    await waitFor(() => expect(router.state.location.pathname).toBe("/second-step"));
    expect(router.state.location.search).toBe("?next=%2F%40coach");
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example"])("is ignored when it is %s", async (next) => {
    mockApi(session);
    const { router } = renderAt(`/login?next=${encodeURIComponent(next)}`);
    await waitFor(() => expect(router.state.location.pathname).toBe("/programs"));
  });

  it("is forgotten when logging out", async () => {
    let signedIn = true;
    mockApi(
      visitor({
        "GET /auth/me": () => (signedIn ? session["GET /auth/me"]!(undefined) : signedOut),
        "POST /auth/logout": () => ((signedIn = false), { status: 204 }),
      }),
    );
    const { user, router } = renderAt("/@coach");
    await header();
    await user.click(screen.getAllByRole("button", { name: "Log out" })[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(router.state.location.search).toBe("");
  });
});
