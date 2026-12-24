import type { ProgramContent, ProgramRole } from "@pwr-bldr/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { mockApi, openEditor, PID, program, renderAt, session } from "./helpers";

const saved = (over: Partial<ProgramContent> = {}, role: ProgramRole = "OWNER", trainee: string | null = null) =>
  program({
    visibility: "PRIVATE",
    access: { role, coach: trainee ? "a@example.com" : null, trainee, canCopy: true },
    stats: { average: null, ratings: 0, copies: 0, myRating: null },
    ...over,
  });

const select = () => screen.queryByRole("button", { name: /^Visibility/ });
const choose = async (user: ReturnType<typeof renderAt>["user"], option: RegExp) => {
  await user.click(select()!);
  await user.click(await screen.findByRole("menuitemradio", { name: option }));
};

describe("visibility in the program header", () => {
  it("shows the owner a tag while viewing and the select while editing", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: saved() }) });
    const { user } = renderAt(`/programs/${PID}`);
    expect(await screen.findByText("Private")).toHaveAttribute("data-slot", "visibility-tag");
    expect(select()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(select()).toHaveTextContent("Private");
    expect(document.querySelector('[data-slot="visibility-tag"]')).toBeNull();
  });

  it("keeps the tag for a full permissions user who is editing", async () => {
    await openEditor(saved({}, "FULL"));
    expect(select()).not.toBeInTheDocument();
    expect(screen.getByText("Private")).toBeInTheDocument();
  });

  it("explains both choices and disables Public on a coached copy", async () => {
    const { user } = await openEditor(saved({}, "OWNER", "ana@example.com"), {
      [`GET /programs/${PID}/shares`]: () => ({ body: [] }),
    });
    await user.click(select()!);
    const menu = await screen.findByRole("menu");
    expect(menu).toHaveTextContent("Program visibility");
    expect(menu).toHaveTextContent("Only you and people you share it with can open it. Only you can copy it.");
    expect(menu).toHaveTextContent("End coaching to make it public.");
    expect(within(menu).getByRole("menuitemradio", { name: /^Public/ })).toHaveAttribute("aria-disabled", "true");
  });

  it("sends visibility only when it changed", async () => {
    const bodies: any[] = [];
    const { user } = await openEditor(saved(), {
      [`PUT /programs/${PID}/content`]: (body) => {
        bodies.push(body);
        return { body: saved() };
      },
    });
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByRole("button", { name: "Edit" });
    expect(bodies[0]).not.toHaveProperty("visibility");

    await user.click(screen.getByRole("button", { name: "Edit" }));
    await choose(user, /^Public/);
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(bodies[1]).toMatchObject({ visibility: "PUBLIC" });
  });

  it("asks before making a public program private, and Cancel keeps the draft", async () => {
    const stats = { average: 4.6, ratings: 38, copies: 1284, myRating: null };
    const { user, calls } = await openEditor(saved({ visibility: "PUBLIC", stats }), {
      [`PUT /programs/${PID}/content`]: () => ({ body: saved() }),
    });
    await choose(user, /^Private/);
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    const dialog = screen.getByRole("alertdialog", { name: "Make Strength private?" });
    expect(dialog).toHaveTextContent("The 1,284 copies already made stay with their owners.");
    expect(calls).not.toContain(`PUT /programs/${PID}/content`);
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(select()).toHaveTextContent("Private");

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await user.click(screen.getByRole("button", { name: "Make private" }));
    expect(calls).toContain(`PUT /programs/${PID}/content`);
  });

  it.each([
    ["ALREADY_PUBLISHED", "You already published this exact program."],
    ["COACHING_ACTIVE", "End coaching before making this program public."],
  ])("keeps the draft and shows the message on %s", async (code, message) => {
    const { user } = await openEditor(saved(), {
      [`PUT /programs/${PID}/content`]: () => ({ status: 409, body: { message, code } }),
    });
    const shown = vi.spyOn(toast, "error");
    await choose(user, /^Public/);
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(shown).toHaveBeenCalledWith(message));
    expect(select()).toHaveTextContent("Public");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it.each(["VISITOR", "FORMER_COACH"] as const)("is read only for %s", async (role) => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: saved({ visibility: "PUBLIC" }, role) }) });
    renderAt(`/programs/${PID}`);
    await screen.findByRole("heading", { name: "Strength" });
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
    if (role === "FORMER_COACH") expect(screen.queryByRole("button", { name: "Copy to my programs" })).not.toBeInTheDocument();
  });
});
