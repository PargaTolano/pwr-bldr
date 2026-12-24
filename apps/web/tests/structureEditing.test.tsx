import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { openEditor, PID, program, session } from "./helpers";

describe("structure editing", () => {
  it("requires a block title", async () => {
    const { user } = await openEditor(program());
    await user.click(screen.getByRole("button", { name: "Add block" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Add block" }));
    expect(await within(dialog).findByText("Enter a title.")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Title"), "Accessories");
    await user.click(within(dialog).getByRole("button", { name: "Add block" }));
    expect(await screen.findByRole("heading", { name: "Accessories" })).toBeInTheDocument();
  });

  it("turns a training day with blocks into a rest day after confirming, and back", async () => {
    const { user } = await openEditor(program());
    const day = screen.getByRole("region", { name: "Day 1" });
    await user.click(within(day).getByRole("button", { name: "Make rest day" }));
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText("Make this a rest day?")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Make rest day" }));
    // The day-type pill (the same word also labels the mobile pill button).
    expect(within(screen.getByRole("region", { name: "Day 1" })).getAllByText("Rest day")[0]).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Day 1" })).queryByRole("button", { name: "Add block" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Day 1" })).queryByRole("heading", { name: "Main lift" })).not.toBeInTheDocument();

    await user.click(within(screen.getByRole("region", { name: "Day 1" })).getByRole("button", { name: "Make training day" }));
    expect(within(screen.getByRole("region", { name: "Day 1" })).getAllByText("Training day")[0]).toBeInTheDocument();
  });

  it("restores the blocks of a rest day on discard", async () => {
    const { user } = await openEditor(program());
    const day = screen.getByRole("region", { name: "Day 1" });
    await user.click(within(day).getByRole("button", { name: "Make rest day" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Make rest day" }));
    await user.click(screen.getByRole("button", { name: "Discard" }));
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(await screen.findByRole("heading", { name: "Main lift" })).toBeInTheDocument();
  });

  it("offers no add-block on a rest day", async () => {
    await openEditor(program());
    const rest = screen.getByRole("region", { name: "Day 2" });
    expect(within(rest).queryByRole("button", { name: "Add block" })).not.toBeInTheDocument();
  });

  it("restores the saved state on a confirmed discard", async () => {
    const { user } = await openEditor(program());
    await user.click(screen.getByRole("button", { name: "Add week" }));
    expect(screen.getByRole("heading", { name: "Week 2" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Discard" }));
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(screen.queryByRole("heading", { name: "Week 2" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("warns before leaving with unsaved changes", async () => {
    const { user, router } = await openEditor(program(), session);
    await user.click(screen.getByRole("button", { name: "Add week" }));
    await user.click(screen.getByRole("link", { name: /Programs/ }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Unsaved changes");
    expect(router.state.location.pathname).toBe(`/programs/${PID}`);
  });

  it("keeps the draft when the session has expired", async () => {
    let attempts = 0;
    const { user } = await openEditor(program(), {
      [`PUT /programs/${PID}/content`]: (body) =>
        ++attempts === 1
          ? { status: 401, body: { message: "Please log in to continue." } }
          : { body: { ...program(), ...body.program, version: 2 } },
      "POST /auth/login": () => ({ body: { user: { id: "u", email: "a@example.com", handle: "a" } } }),
    });
    await user.click(screen.getByRole("button", { name: "Add week" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    const dialog = await screen.findByRole("dialog", { name: "Log in to save" });
    expect(screen.getByText("Week 2")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Email"), "a@example.com");
    await user.type(within(dialog).getByLabelText("Password"), "password123");
    await user.click(within(dialog).getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Week 2" })).toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});
