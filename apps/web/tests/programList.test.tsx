import type { ProgramListItem } from "@pwr-bldr/shared";
import { screen, within } from "@testing-library/react";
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
  item(1, { name: "Mine" }),
  item(2, { name: "Coaching Ana", relation: "COACHED", trainee: "ana@example.com", coach: "me@example.com" }),
  item(3, { name: "From Ben", relation: "SHARED", level: "VIEW_COPY" }),
  item(4, { name: "From Coach", relation: "SHARED", level: "TRAINEE", trainee: "me@example.com", coach: "c@example.com" }),
];

const names = () =>
  screen.queryAllByRole("row").slice(1).map((row) => within(row).getByRole("link").textContent);

function open(list = programs) {
  mockApi({ ...session, "GET /programs": () => ({ body: list }) });
  return renderAt("/programs");
}

describe("program list tabs (FR-014)", () => {
  it("starts on All and filters by tab", async () => {
    const { user } = open();
    await screen.findByText("Mine");
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
    expect(names()).toEqual(["Mine", "Coaching Ana", "From Ben", "From Coach"]);
    await user.click(screen.getByRole("tab", { name: "Owned" }));
    expect(names()).toEqual(["Mine"]);
    await user.click(screen.getByRole("tab", { name: "Shared" }));
    expect(names()).toEqual(["From Ben", "From Coach"]);
    await user.click(screen.getByRole("tab", { name: "Coached" }));
    expect(names()).toEqual(["Coaching Ana"]);
  });

  it("shows coach and trainee, and Delete only for the user's own programs", async () => {
    open();
    await screen.findByText("Mine");
    const row = (name: string) => screen.getByRole("link", { name }).closest("tr")!;
    expect(within(row("Coaching Ana")).getByText("ana@example.com")).toBeInTheDocument();
    expect(within(row("From Coach")).getByText("c@example.com")).toBeInTheDocument();
    expect(within(row("Mine")).getAllByText("—")).toHaveLength(2);
    expect(within(row("Coaching Ana")).getByRole("button", { name: "Delete Coaching Ana" })).toBeInTheDocument();
    expect(within(row("From Ben")).queryByRole("button")).not.toBeInTheDocument();
  });

  it("has its own empty message per tab and no other filter (FR-017)", async () => {
    const { user } = open([]);
    expect(await screen.findByText("No programs yet. Create your first one.")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Owned" }));
    expect(screen.getByText("You have no programs of your own yet.")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Shared" }));
    expect(screen.getByText("Nobody has shared a program with you yet.")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Coached" }));
    expect(screen.getByText("You are not coaching anyone yet.")).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });
});
