// Loading skeletons (feature 008, US9): what each screen and dialog shows while its data is on the way.
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "../src/App";
import { routes } from "../src/routes";
import { mockApi, PID, program, renderAt, session, SQUAT } from "./helpers";

type Handlers = Parameters<typeof mockApi>[0];

/** As mockApi, but the calls named in `held` never answer. */
function mockHeld(handlers: Handlers, ...held: string[]) {
  mockApi(handlers);
  const answer = globalThis.fetch;
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    const key = `${init.method} ${url.replace(/^\/api/, "").split("?")[0]}`;
    return held.includes(key) ? new Promise<Response>(() => {}) : answer(url, init);
  });
}

const blocks = (root: ParentNode) => [...root.querySelectorAll('[data-slot="skeleton"]')];
const busy = (root: ParentNode) => root.querySelector('[aria-busy="true"]');
const main = () => document.querySelector('[data-slot="main"]') as HTMLElement;

beforeEach(cleanup);

describe("session check", () => {
  it("shows the app layout with blocks in place of user data", async () => {
    mockHeld(session, "GET /auth/me");
    renderAt("/progress");
    const rail = await screen.findByRole("navigation", { name: "Main" });
    expect(blocks(rail)).toHaveLength(2);
    expect(within(rail).queryByRole("link")).not.toBeInTheDocument();
    expect(within(rail).getByRole("button", { name: "Log out" })).toBeInTheDocument();
    expect(blocks(main())).toHaveLength(3);
    expect(busy(main())).not.toBeNull();
  });

  it("shows the account layout on account paths", async () => {
    mockHeld(session, "GET /auth/me");
    renderAt("/account/security");
    const rail = await screen.findByRole("navigation", { name: "Account" });
    expect(within(rail).getByRole("link", { name: "Security" })).toBeInTheDocument();
    expect(blocks(main())).toHaveLength(3);
  });

  it.each(["/login", "/signup", "/forgot-password"])("shows no app layout on %s", async (path) => {
    mockHeld(session, "GET /auth/me");
    renderAt(path);
    await waitFor(() => expect(busy(document.body)).not.toBeNull());
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(blocks(document.body)).toHaveLength(0);
  });
});

describe("program list", () => {
  it("draws the title and New program at once", async () => {
    mockHeld(session, "GET /programs");
    renderAt("/programs");
    expect(await screen.findByRole("heading", { name: "Programs" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New program" })).toBeInTheDocument();
    expect(blocks(main())).toHaveLength(4);
    expect(busy(main())).not.toBeNull();
  });

  it("replaces the skeleton with the error", async () => {
    mockApi({ ...session, "GET /programs": () => ({ status: 500, body: {} }) });
    renderAt("/programs");
    expect(await screen.findByRole("alert", {}, { timeout: 10000 })).toBeInTheDocument();
    expect(blocks(main())).toHaveLength(0);
  });
});

describe("program", () => {
  it("shows three blocks", async () => {
    mockHeld(session, `GET /programs/${PID}`);
    renderAt(`/programs/${PID}`);
    await waitFor(() => expect(blocks(main())).toHaveLength(3));
  });

  it("replaces the skeleton with the error", async () => {
    mockApi(session);
    renderAt(`/programs/${PID}`);
    expect(await screen.findByRole("alert", {}, { timeout: 10000 })).toBeInTheDocument();
    expect(blocks(main())).toHaveLength(0);
  });
});

describe("trainee list", () => {
  it("draws the title over the blocks", async () => {
    mockHeld(session, "GET /coaching/trainees");
    renderAt("/trainees");
    expect(await screen.findByRole("heading", { name: "Trainees" })).toBeInTheDocument();
    expect(blocks(main())).toHaveLength(4);
  });
});

describe("Hub", () => {
  it("shows blocks under the search", async () => {
    mockHeld(session, "GET /hub/programs");
    renderAt("/hub");
    expect(await screen.findByRole("searchbox", { name: "Search public programs" })).toBeInTheDocument();
    await waitFor(() => expect(blocks(main()).length).toBeGreaterThan(0));
  });
});

describe("dialogs", () => {
  const handlers: Handlers = {
    ...session,
    [`GET /programs/${PID}`]: () => ({ body: program() }),
    "GET /exercises": () => ({ body: [{ id: SQUAT, name: "Squat", equipment: "barbell", custom: false }] }),
  };

  async function openPicker() {
    const { user } = renderAt(`/programs/${PID}`);
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Add exercise" }));
    await user.click(screen.getByRole("button", { name: "Choose exercise" }));
    return { user, dialog: await screen.findByRole("dialog", { name: "Choose exercise" }) };
  }

  it("Choose exercise shows eight rows under the search field", async () => {
    mockHeld(handlers, "GET /exercises");
    const { dialog } = await openPicker();
    expect(within(dialog).getByRole("searchbox", { name: "Search exercises" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Create exercise" })).toBeInTheDocument();
    expect(blocks(dialog)).toHaveLength(8);
    expect(busy(dialog)).not.toBeNull();
  });

  it("Exercise details shows its blocks and the Instructions label", async () => {
    mockHeld(handlers, `GET /exercises/${SQUAT}`);
    const { user, dialog } = await openPicker();
    await user.click(await within(dialog).findByRole("button", { name: "Details of Squat" }));
    const details = await screen.findByRole("dialog", { name: /^Exercise/ });
    expect(within(details).getByRole("heading", { name: "Instructions" })).toBeInTheDocument();
    expect(blocks(details)).toHaveLength(8);
  });
});

it("keeps the data on screen during a refresh", async () => {
  mockApi({ ...session, "GET /programs": () => ({ body: [] }) });
  const client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/programs"] })} />
    </QueryClientProvider>,
  );
  await screen.findByRole("tablist", { name: "Filter programs" });
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  void client.invalidateQueries({ queryKey: ["programs"] });
  await waitFor(() => expect(client.isFetching()).toBeGreaterThan(0));
  expect(blocks(main())).toHaveLength(0);
  expect(screen.getByRole("tablist", { name: "Filter programs" })).toBeInTheDocument();
});

it("has no “Loading…” text left in the app", () => {
  const src = resolve(process.cwd(), "src");
  const found = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .filter((file) => /Loading(…|\.\.\.)/.test(readFileSync(join(src, file), "utf8")));
  expect(found).toEqual([]);
});
