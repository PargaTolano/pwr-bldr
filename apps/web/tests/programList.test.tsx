import type { ProgramListItem } from "@pwr-bldr/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, renderAt, session, uid } from "./helpers";

const item = (n: number, over: Partial<ProgramListItem>): ProgramListItem => ({
  id: uid(n),
  name: `P${n}`,
  unitSystem: "METRIC",
  relation: "OWNED",
  level: null,
  trainee: null,
  coach: null,
  updatedAt: "2026-12-01T10:00:00.000Z",
  ...over,
});

const programs = [
  item(1, { name: "Mine", updatedAt: "2026-12-03T10:00:00.000Z" }),
  item(2, { name: "Coaching Ana", relation: "COACHED", trainee: "ana@example.com", coach: "me@example.com", updatedAt: "2026-12-02T10:00:00.000Z" }),
  item(3, { name: "From Ben", relation: "SHARED", level: "VIEW_COPY", updatedAt: "2026-12-01T10:00:00.000Z" }),
  item(4, { name: "From Coach", relation: "SHARED", level: "TRAINEE", trainee: "me@example.com", coach: "c@example.com", updatedAt: "2026-11-30T10:00:00.000Z" }),
];

const names = () =>
  screen.queryAllByRole("row").slice(1).map((row) => within(row).getByRole("link").textContent);

function open(list = programs, extra: Record<string, () => { body: unknown }> = {}) {
  mockApi({ ...session, "GET /programs": () => ({ body: list }), ...extra });
  return renderAt("/programs");
}

describe("program list tabs (FR-012)", () => {
  it("starts on All and filters by tab, newest first", async () => {
    const { user } = open();
    await screen.findByText("Mine");
    expect(screen.getByRole("tab", { name: /^All/ })).toHaveAttribute("aria-selected", "true");
    expect(names()).toEqual(["Mine", "Coaching Ana", "From Ben", "From Coach"]);
    await user.click(screen.getByRole("tab", { name: /^Owned/ }));
    expect(names()).toEqual(["Mine"]);
    await user.click(screen.getByRole("tab", { name: /^Shared/ }));
    expect(names()).toEqual(["From Ben", "From Coach"]);
    await user.click(screen.getByRole("tab", { name: /^Coached/ }));
    expect(names()).toEqual(["Coaching Ana"]);
  });

  it("shows a count on each filter", async () => {
    open();
    await screen.findByText("Mine");
    expect(screen.getByRole("tab", { name: /^All/ })).toHaveTextContent("4");
    expect(screen.getByRole("tab", { name: /^Owned/ })).toHaveTextContent("1");
    expect(screen.getByRole("tab", { name: /^Shared/ })).toHaveTextContent("2");
    expect(screen.getByRole("tab", { name: /^Coached/ })).toHaveTextContent("1");
  });

  it("gives the list header a summary that counts coached programs", async () => {
    open();
    expect(await screen.findByText("4 programs · 1 you coach")).toBeInTheDocument();
  });

  it("shows the role pill for each row", async () => {
    open();
    await screen.findByText("Mine");
    const row = (name: string) => screen.getByRole("link", { name }).closest<HTMLElement>('[role="row"]')!;
    expect(within(row("Mine")).getByText("Owner")).toBeInTheDocument();
    expect(within(row("Coaching Ana")).getByText("Coaching")).toBeInTheDocument();
    expect(within(row("From Ben")).getByText("View and copy")).toBeInTheDocument();
    expect(within(row("From Coach")).getByText("Trainee")).toBeInTheDocument();
  });

  it("shows coach and trainee, and Delete only for the user's own programs", async () => {
    open();
    await screen.findByText("Mine");
    const row = (name: string) => screen.getByRole("link", { name }).closest<HTMLElement>('[role="row"]')!;
    expect(within(row("Coaching Ana")).getByText("ana@example.com")).toBeInTheDocument();
    expect(within(row("From Coach")).getByText("c@example.com")).toBeInTheDocument();
    expect(within(row("Mine")).getAllByText("—")).toHaveLength(2);
    expect(within(row("Coaching Ana")).getByRole("button", { name: "Delete Coaching Ana" })).toBeInTheDocument();
    expect(within(row("From Ben")).queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
  });

  it("marks the viewer as You, with the initial of their own email", async () => {
    open();
    await screen.findByText("Mine");
    const row = screen.getByRole("link", { name: "Coaching Ana" }).closest<HTMLElement>('[role="row"]')!;
    // The session user is a@example.com.
    expect((await within(row).findByText("You")).previousElementSibling).toHaveTextContent("A");
  });

  it("has its own empty message per tab", async () => {
    const { user } = open([]);
    expect(await screen.findByText("No programs yet. Create your first one.")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /^Owned/ }));
    expect(screen.getByText("You have no programs of your own yet.")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /^Shared/ }));
    expect(screen.getByText("Nobody has shared a program with you yet.")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /^Coached/ }));
    expect(screen.getByText("You are not coaching anyone yet.")).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(4);
  });
});

describe("program list search (FR-012)", () => {
  it("narrows within the selected filter, ignoring case", async () => {
    const { user } = open();
    await screen.findByText("Mine");
    await user.type(screen.getByRole("searchbox", { name: "Search programs" }), "FROM");
    expect(names()).toEqual(["From Ben", "From Coach"]);
    expect(screen.getByRole("tab", { name: /^All/ })).toHaveTextContent("4");
  });

  it("says when nothing matches", async () => {
    const { user } = open();
    await screen.findByText("Mine");
    await user.type(screen.getByRole("searchbox", { name: "Search programs" }), "zzz");
    expect(screen.getByText("No programs match ‘zzz’.")).toBeInTheDocument();
  });
});

describe("program list Duplicate (FR-015, FR-015a)", () => {
  it("offers Duplicate on every row the user may copy, and not on trainee rows", async () => {
    open();
    await screen.findByText("Mine");
    const row = (name: string) => screen.getByRole("link", { name }).closest<HTMLElement>('[role="row"]')!;
    expect(within(row("Mine")).getByRole("button", { name: "Duplicate Mine" })).toBeInTheDocument();
    expect(within(row("Coaching Ana")).getByRole("button", { name: "Duplicate Coaching Ana" })).toBeInTheDocument();
    expect(within(row("From Ben")).getByRole("button", { name: "Duplicate From Ben" })).toBeInTheDocument();
    expect(within(row("From Coach")).queryByRole("button", { name: "Duplicate From Coach" })).not.toBeInTheDocument();
  });

  it("copies the program from its row", async () => {
    const sent: string[] = [];
    const { user } = open(programs, {
      [`POST /programs/${uid(1)}/copy`]: () => {
        sent.push("copy");
        return { status: 201, body: { id: uid(9) } };
      },
    });
    await screen.findByText("Mine");
    await user.click(screen.getByRole("button", { name: "Duplicate Mine" }));
    await waitFor(() => expect(sent).toEqual(["copy"]));
  });
});
