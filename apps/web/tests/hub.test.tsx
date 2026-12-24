import type { HubProgram, HubProgramList } from "@pwr-bldr/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi, program, renderAt, session, uid } from "./helpers";

const card = (n: number, over: Partial<HubProgram> = {}): HubProgram => ({
  id: uid(500 + n),
  name: `Program ${n}`,
  description: "A plan",
  tags: ["Hypertrophy", "Upper/lower", "Intermediate"],
  average: 4.6,
  copies: 1284,
  weeks: 8,
  daysPerWeek: 4,
  author: { handle: "@coach", deleted: false },
  ...over,
});

/** Serves `all` in groups of 8, filtering by name, and records the queries. */
function serve(all: HubProgram[] | (() => HubProgram[]), extra: Parameters<typeof mockApi>[0] = {}) {
  const queries: URLSearchParams[] = [];
  mockApi({ ...session, ...extra });
  const mocked = globalThis.fetch;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!url.startsWith("/api/hub/programs")) return mocked(url, init);
    const query = new URL(url, "http://x").searchParams;
    queries.push(query);
    const list = typeof all === "function" ? all() : all;
    const q = (query.get("q") ?? "").toLowerCase();
    const found = list.filter((p) => p.name.toLowerCase().includes(q));
    const offset = Number(query.get("offset") ?? 0);
    const body: HubProgramList = { total: list.length, matching: found.length, programs: found.slice(offset, offset + 8) };
    return new Response(JSON.stringify(body), { status: 200 });
  });
  return queries;
}

const cards = () => Array.from(document.querySelectorAll<HTMLElement>('[data-slot="program-card"]'));
const rail = async () => (await screen.findAllByRole("navigation", { name: "Main" }))[0]!;
const loadMore = () => screen.queryByRole("button", { name: "Load more" });

describe("the Hub (009 US3)", () => {
  it("is linked between Programs and Progress and highlighted while open", async () => {
    serve([]);
    renderAt("/hub");
    const nav = await rail();
    await screen.findByRole("heading", { name: "Hub" });
    // The account link of the session bar is not one of them.
    const links = Array.from(nav.querySelectorAll('[data-slot="nav-item"]'), (l) => l.textContent);
    expect(links).toEqual(["Programs", "Hub", "Progress"]);
    expect(within(nav).getByRole("link", { name: "Hub" })).toHaveAttribute("aria-current", "page");
  });

  it("shows the total and each card's values, with the author as text", async () => {
    serve([card(1)]);
    renderAt("/hub");
    expect(await screen.findByText("1 public program")).toBeInTheDocument();
    const [first] = cards();
    for (const text of ["Program 1", "Public", "A plan", "Hypertrophy", "Upper/lower", "+1", "4.6", "1,284", "8 weeks · 4 days/wk", "by @coach"]) {
      expect(first).toHaveTextContent(text);
    }
    expect(first).not.toHaveTextContent("Intermediate");
    const links = within(first!).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", `/programs/${uid(501)}`);
  });

  it("writes single counts and unrated programs in words", async () => {
    serve([card(1, { weeks: 1, daysPerWeek: 1, copies: 1, average: null, tags: [] })]);
    renderAt("/hub");
    await screen.findByText("Program 1");
    expect(cards()[0]).toHaveTextContent("1 week · 1 day/wk");
    expect(cards()[0]).toHaveTextContent("No ratings yet");
    expect(cards()[0]).toHaveTextContent("1 copy");
  });

  it("searches after a pause and shows how many match", async () => {
    const queries = serve([card(1), card(2, { name: "Meet Peak" })]);
    const { user, router } = renderAt("/hub");
    await screen.findByText("2 public programs");
    await user.type(screen.getByRole("searchbox", { name: "Search public programs" }), "peak");
    expect(await screen.findByText("1 of 2 public programs")).toBeInTheDocument();
    expect(queries.map((q) => q.get("q")).filter(Boolean)).toEqual(["peak"]);
    expect(router.state.location.search).toBe("?q=peak");
  });

  it("changes the order", async () => {
    const queries = serve([card(1)]);
    const { user, router } = renderAt("/hub");
    await screen.findByText("Program 1");
    expect(screen.getByRole("radio", { name: /Popularity/ })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: /Stars/ }));
    await waitFor(() => expect(queries.at(-1)!.get("sort")).toBe("stars"));
    expect(router.state.location.search).toBe("?sort=stars");
  });

  it("loads more in groups of 8, without repeats when results shift", async () => {
    let list = Array.from({ length: 10 }, (_, i) => card(i + 1));
    serve(() => list);
    const { user } = renderAt("/hub");
    await screen.findByText("Program 1");
    expect(cards()).toHaveLength(8);
    list = [card(99), ...list];
    await user.click(loadMore()!);
    await screen.findByText("Program 10");
    expect(cards()).toHaveLength(10);
    expect(loadMore()).toBeNull();
  });

  it("offers to clear the filters when nothing matches", async () => {
    serve([card(1)]);
    const { user, router } = renderAt("/hub?q=zzz&sort=name");
    expect(await screen.findByText("No programs match")).toBeInTheDocument();
    expect(screen.getByText("0 of 1 public programs")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await screen.findByText("Program 1");
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(router.state.location.search).toBe("?sort=name");
  });

  it("keeps search and order when coming back from a program", async () => {
    const list = [card(1)];
    serve(list, { [`GET /programs/${uid(501)}`]: () => ({ body: program({ id: uid(501) }) }) });
    const { user, router } = renderAt("/hub?q=program&sort=stars");
    await user.click(await screen.findByRole("link", { name: "Program 1" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/programs/${uid(501)}`));
    await router.navigate(-1);
    expect(await screen.findByRole("searchbox")).toHaveValue("program");
    expect(screen.getByRole("radio", { name: /Stars/ })).toBeChecked();
  });
});
