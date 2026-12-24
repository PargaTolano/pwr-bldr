import type { ProgramContent, ProgramRole, ProgramStats } from "@pwr-bldr/shared";
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, PID, program, renderAt, session } from "./helpers";

const none: ProgramStats = { average: null, ratings: 0, copies: 0, myRating: null };

function show(role: ProgramRole, stats: ProgramStats | null, over: Partial<ProgramContent> = {}) {
  const sent: string[] = [];
  const saved = program({
    visibility: "PUBLIC",
    stats,
    access: { role, coach: null, trainee: null, canCopy: true },
    ...over,
  });
  mockApi({
    ...session,
    [`GET /programs/${PID}`]: () => ({ body: saved }),
    [`PUT /programs/${PID}/rating`]: (body) => {
      sent.push(`PUT ${body.stars}`);
      return { body: { average: body.stars, ratings: 1, copies: stats?.copies ?? 0, myRating: body.stars } };
    },
    [`DELETE /programs/${PID}/rating`]: () => {
      sent.push("DELETE");
      return { body: { ...none, copies: stats?.copies ?? 0 } };
    },
  });
  return { ...renderAt(`/programs/${PID}`), sent };
}

const statsText = () => document.querySelector('[data-slot="program-stats"]')?.textContent?.replace(/\s+/g, " ");
const heading = () => screen.findByRole("heading", { name: "Strength" });

describe("program stats (FR-015)", () => {
  it("reads No ratings yet", async () => {
    show("OWNER", none);
    await heading();
    expect(statsText()).toContain("No ratings yet");
    expect(statsText()).toContain("0 copies");
  });

  it("writes one rating and one copy in the singular", async () => {
    show("OWNER", { average: 5, ratings: 1, copies: 1, myRating: null });
    await heading();
    expect(statsText()).toContain("5.0");
    expect(statsText()).toMatch(/1 rating(?!s)/);
    expect(statsText()).toMatch(/1 copy/);
  });

  it("writes many with a thousands separator", async () => {
    show("VISITOR", { average: 4.6, ratings: 38, copies: 1284, myRating: null });
    await heading();
    expect(statsText()).toContain("38 ratings");
    expect(statsText()).toContain("1,284 copies");
  });

  it("is absent without stats", async () => {
    show("TRAINEE", null, { visibility: "PRIVATE" });
    await heading();
    expect(statsText()).toBeUndefined();
    expect(screen.queryByRole("button", { name: "Rate" })).not.toBeInTheDocument();
  });
});

describe("rating (FR-014)", () => {
  it.each(["VISITOR", "FULL", "VIEW_COPY"] as ProgramRole[])("is offered to %s", async (role) => {
    show(role, none);
    expect(await screen.findByRole("button", { name: "Rate" })).toBeInTheDocument();
  });

  it("is not offered to the owner, nor on a private program", async () => {
    show("OWNER", none);
    await heading();
    expect(screen.queryByRole("button", { name: "Rate" })).not.toBeInTheDocument();
  });

  it("is not offered while private", async () => {
    show("FULL", null, { visibility: "PRIVATE" });
    await heading();
    expect(screen.queryByRole("button", { name: "Rate" })).not.toBeInTheDocument();
  });

  it("is chosen by keyboard: arrows move, Enter picks", async () => {
    const { user, sent } = show("VISITOR", none);
    await user.click(await screen.findByRole("button", { name: "Rate" }));
    expect(screen.getByText("Rate this program")).toBeInTheDocument();
    expect(screen.getByText("Pick 1 to 5 stars.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove rating" })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "1 star" })).toHaveFocus();
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "4 stars" })).toHaveFocus();
    expect(sent).toEqual([]);
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("button", { name: "Your rating: 4" })).toBeInTheDocument();
    expect(sent).toEqual(["PUT 4"]);
    expect(statsText()).toMatch(/4\.0.*1 rating/);
  });

  it("changes and removes a rating", async () => {
    const { user, sent } = show("VISITOR", { average: 4, ratings: 1, copies: 0, myRating: 4 });
    await user.click(await screen.findByRole("button", { name: "Your rating: 4" }));
    expect(screen.getByText("4 of 5 stars. Pick again to change it.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "4 stars" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "4 stars" })).toHaveFocus();
    await user.click(screen.getByRole("radio", { name: "2 stars" }));
    await user.click(await screen.findByRole("button", { name: "Your rating: 2" }));
    await user.click(screen.getByRole("button", { name: "Remove rating" }));
    expect(await screen.findByRole("button", { name: "Rate" })).toBeInTheDocument();
    await waitFor(() => expect(statsText()).toContain("No ratings yet"));
    expect(sent).toEqual(["PUT 2", "DELETE"]);
  });
});
