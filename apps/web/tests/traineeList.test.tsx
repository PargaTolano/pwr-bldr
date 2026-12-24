import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, renderAt, session } from "./helpers";

const trainee = (n: number, over: Record<string, unknown> = {}) => ({
  userId: `00000000-0000-4000-8000-00000000000${n}`,
  email: `person${n}@example.com`,
  handle: `person${n}`,
  pictureUrl: null,
  deleted: false,
  programs: [{ id: `p${n}`, name: `Plan ${n}` }],
  lastSessionAt: "2026-12-18T18:12:00.000Z",
  trainedThisWeek: true,
  inactive: false,
  completionRate: 92,
  ...over,
});

const list = (trainees: ReturnType<typeof trainee>[], isCoach = true) => ({
  isCoach,
  counts: {
    all: trainees.length,
    thisWeek: trainees.filter((t) => t.trainedThisWeek).length,
    inactive: trainees.filter((t) => t.inactive).length,
  },
  trainees,
});

const three = [
  trainee(1),
  trainee(2, { trainedThisWeek: false, completionRate: 70 }),
  trainee(3, { inactive: true, trainedThisWeek: false, completionRate: null, lastSessionAt: null, email: "x".repeat(60) + "@example.com" }),
];

const open = (body: unknown) => {
  mockApi({ ...session, "GET /coaching/trainees": () => ({ body }) });
  return renderAt("/trainees");
};

describe("trainee list", () => {
  it("reads the header as trainees and trained this week", async () => {
    open(list(three));
    expect(await screen.findByText("3 trainees · 1 trained this week")).toBeInTheDocument();
  });

  it("shows each filter with its count and applies it", async () => {
    const { user } = open(list(three));
    await screen.findByText("3 trainees · 1 trained this week");
    expect(screen.getByRole("tab", { name: /^All\s*3$/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /^This week\s*1$/ })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /^Inactive\s*1$/ }));
    const table = screen.getByRole("table", { name: "Trainees" });
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(within(table).getByText("@person3")).toBeInTheDocument();
  });

  it("searches handle or email, ignoring case, and keeps the term when nothing matches", async () => {
    const { user } = open(list(three));
    await screen.findByText("3 trainees · 1 trained this week");
    await user.type(screen.getByRole("searchbox", { name: "Search trainees" }), "PERSON2");
    const table = screen.getByRole("table", { name: "Trainees" });
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "nobody");
    expect(screen.getByText("No trainees match ‘nobody’.")).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("nobody");
  });

  it("shows avatar initial, handle, pill, email, program and last session in each row", async () => {
    open(list(three));
    await screen.findByText("3 trainees · 1 trained this week");
    const row = within(screen.getByRole("table", { name: "Trainees" })).getAllByRole("row")[1]!;
    // The handle's initial, and the program's "P" that only the mobile card shows.
    expect(within(row).getAllByText("P").map((e) => e.className.includes("md:hidden"))).toEqual([false, true]);
    expect(within(row).getByRole("link", { name: "@person1" })).toHaveAttribute("href", expect.stringContaining("/trainees/"));
    expect(within(row).getByText("92% done")).toBeInTheDocument();
    expect(within(row).getByText("person1@example.com")).toBeInTheDocument();
    expect(within(row).getByText("Plan 1")).toBeInTheDocument();
    expect(within(row).getByText(/Dec 18, 2026|18 Dec 2026|2026/)).toBeInTheDocument();
    const never = within(screen.getByRole("table", { name: "Trainees" })).getAllByRole("row")[3]!;
    expect(within(never).getByText("Inactive")).toBeInTheDocument();
    expect(within(never).getByText("—")).toBeInTheDocument();
  });

  it("opens the trainee's dashboard from anywhere on the row", async () => {
    const { router } = open(list(three));
    fireEvent.click(await screen.findByText("person1@example.com"));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/trainees/${three[0]!.userId}`));
  });

  it("says why a filter is empty when there is no search term", async () => {
    const { user } = open(list([trainee(1, { trainedThisWeek: false })]));
    await user.click(await screen.findByRole("tab", { name: /^This week\s*0$/ }));
    expect(screen.getByText("No trainees have trained this week.")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /^Inactive\s*0$/ }));
    expect(screen.getByText("No trainees are inactive.")).toBeInTheDocument();
  });

  it("lists one row per trainee, stacked below 768 px", async () => {
    open(list(three));
    await screen.findByText("3 trainees · 1 trained this week");
    const rows = within(screen.getByRole("table", { name: "Trainees" })).getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(rows[1]).toHaveClass("max-md:flex-col");
  });

  it("cuts off a long email but keeps the full text in the title", async () => {
    open(list(three));
    await screen.findByText("3 trainees · 1 trained this week");
    const email = "x".repeat(60) + "@example.com";
    for (const el of screen.getAllByTitle(email)) expect(el).toHaveClass("truncate");
  });

  it("sends a non-coach back to the programs", async () => {
    const { router } = open(list([], false));
    await waitFor(() => expect(router.state.location.pathname).toBe("/programs"));
  });
});
