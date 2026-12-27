import type { CoachReview, PublicProfile } from "@pwr-bldr/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { coachedFor } from "../src/lib/coachedFor";
import { mockApi, renderAt, session } from "./helpers";

type Handlers = Parameters<typeof mockApi>[0];

const review = (n: number, over: Partial<CoachReview> = {}): CoachReview => ({
  handle: `@t${n}`, pictureUrl: null, stars: 5, text: `Review ${n}`, updatedAt: "2026-11-30T12:00:00.000Z", coachedDays: 190, program: "Plan", ...over,
});

const viewer = { own: false, canRequest: false, requestId: null, canReview: false, reviewProgram: null, review: null };
const CAN = { ...viewer, canReview: true, reviewProgram: "Peak plan" };

const profile = (over: Partial<PublicProfile> = {}): PublicProfile => ({
  handle: "@coach", displayName: "Coach Rivera", pictureUrl: null, bio: null, joinedAt: "2025-03-14T12:00:00.000Z", publicPrograms: 0,
  coach: { activeTrainees: 2 }, featured: null,
  reviews: { average: 4.6, count: 6, breakdown: [4, 1, 1, 0, 0], first: [review(1), review(2, { stars: 4, text: "" }), review(3), review(4)] },
  viewer,
  ...over,
});

function open(current: () => PublicProfile, handlers: Handlers = {}) {
  const calls = mockApi({ ...session, "GET /profiles/coach": () => ({ body: current() }), ...handlers });
  return { ...renderAt("/@coach"), calls };
}

const section = async () => {
  // The loading screen draws this section's title too.
  await screen.findByRole("heading", { level: 1 });
  return within(screen.getByRole("region", { name: "Coaching reviews" }));
};

describe("coach reviews (009 US8)", () => {
  it("sums up the rating in the header and in the breakdown", async () => {
    open(() => profile());
    const reviews = await section();
    const summary = within(document.querySelector<HTMLElement>('[data-slot="rating-summary"]')!);
    expect(summary.getByText("4.6")).toBeInTheDocument();
    expect(summary.getByRole("img", { name: "4.6 of 5 stars" })).toBeInTheDocument();
    expect(summary.getByText("from 6 trainee reviews")).toBeInTheDocument();
    const rows = within(document.querySelector<HTMLElement>('[data-slot="rating-breakdown"]')!).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual(["5 ★5 stars: 4", "4 ★4 stars: 1", "3 ★3 stars: 1", "2 ★2 stars: 0", "1 ★1 star: 0"]);
    expect(reviews.queryByRole("button", { name: /review$/ })).toBeNull();
  });

  it("shows each review with its author, stars, coaching, text and date", async () => {
    open(() => profile());
    await section();
    const [first, second] = Array.from(document.querySelectorAll<HTMLElement>('[data-slot="review-card"]'));
    for (const text of ["@t1", "Coached 6 months · Plan", "Review 1", "Nov 30, 2026"]) expect(first).toHaveTextContent(text);
    expect(within(first!).getByRole("link", { name: "@t1" })).toHaveAttribute("href", "/@t1");
    expect(within(second!).getByRole("img", { name: "4 of 5 stars" })).toBeInTheDocument();
  });

  it("adds the rest on the same page", async () => {
    const { user } = open(() => profile(), {
      // One moved from the first ones to the rest meanwhile.
      "GET /coaching/reviews/coach": () => ({ body: { reviews: [review(4), review(5), review(6)] } }),
    });
    const reviews = await section();
    expect(document.querySelectorAll('[data-slot="review-card"]')).toHaveLength(4);
    await user.click(reviews.getByRole("button", { name: "See all 6 reviews" }));
    await waitFor(() => expect(document.querySelectorAll('[data-slot="review-card"]')).toHaveLength(6));
    expect(reviews.queryByRole("button", { name: /See all/ })).toBeNull();
  });

  it("is absent when not sent, and says when there is none", async () => {
    open(() => profile({ reviews: null }));
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByText("Coaching reviews")).toBeNull();
    expect(document.querySelector('[data-slot="rating-summary"]')).toBeNull();
  });

  it("has no rating without reviews, but lets a former trainee write the first", async () => {
    open(() => profile({ coach: null, reviews: null, viewer: CAN }));
    const reviews = await section();
    expect(reviews.getByText("No reviews yet.")).toBeInTheDocument();
    expect(reviews.getByRole("button", { name: "Leave a review" })).toBeInTheDocument();
    expect(document.querySelector('[data-slot="rating-summary"]')).toBeNull();
  });

  it("is written with stars and an optional text, naming the program first", async () => {
    let mine: { stars: number; text: string } | null = null;
    const { user } = open(() => profile({ viewer: { ...CAN, review: mine } }), {
      "PUT /coaching/reviews/coach": (body) => ((mine = body), { body }),
    });
    await user.click((await section()).getByRole("button", { name: "Leave a review" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Review @coach" }));
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(/Peak plan/);
    expect(dialog.getByLabelText("Your review (optional)")).toHaveAttribute("maxlength", "500");
    await user.click(dialog.getByRole("button", { name: "Send review" }));
    expect(dialog.getByRole("alert")).toHaveTextContent("Choose 1 to 5 stars.");
    expect(mine).toBeNull();
    await user.click(dialog.getByRole("radio", { name: "4 stars" }));
    await user.click(dialog.getByRole("button", { name: "Send review" }));
    expect(await screen.findByRole("button", { name: "Edit your review" })).toBeInTheDocument();
    expect(mine).toEqual({ stars: 4, text: "" });
  });

  it("is edited and removed", async () => {
    let mine: { stars: number; text: string } | null = { stars: 3, text: "Fine." };
    const { user, calls } = open(() => profile({ viewer: { ...CAN, review: mine } }), {
      "PUT /coaching/reviews/coach": (body) => ((mine = body), { body }),
      "DELETE /coaching/reviews/coach": () => ((mine = null), { status: 204 }),
    });
    const edit = async () => {
      await user.click(await screen.findByRole("button", { name: "Edit your review" }));
      return within(await screen.findByRole("dialog", { name: "Edit your review" }));
    };
    let dialog = await edit();
    expect(dialog.getByRole("radio", { name: "3 stars" })).toBeChecked();
    await user.type(dialog.getByLabelText("Your review (optional)"), " Good.");
    await user.click(dialog.getByRole("button", { name: "Save review" }));
    await waitFor(() => expect(mine).toEqual({ stars: 3, text: "Fine. Good." }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    dialog = await edit();
    await user.click(dialog.getByRole("button", { name: "Remove" }));
    await user.click(within(await screen.findByRole("alertdialog", { name: "Remove your review?" })).getByRole("button", { name: "Remove" }));
    expect(await screen.findByRole("button", { name: "Leave a review" })).toBeInTheDocument();
    expect(calls).toContain("DELETE /coaching/reviews/coach");
  });
});

describe("how long someone was coached (R14)", () => {
  it.each([[28, "4 weeks"], [60, "8 weeks"], [61, "2 months"], [190, "6 months"], [364, "11 months"], [365, "1 year"], [800, "2 years"]])(
    "writes %i days as %s",
    (days, words) => expect(coachedFor(days)).toBe(words),
  );
});
