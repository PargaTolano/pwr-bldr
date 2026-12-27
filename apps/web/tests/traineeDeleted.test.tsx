import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { mockApi, openEditor, PID, program, renderAt, session } from "./helpers";

const view = (traineeDeleted: boolean) => {
  mockApi({
    ...session,
    [`GET /programs/${PID}`]: () => ({
      body: program({
        access: { role: "OWNER", coach: "a@example.com", trainee: "t@example.com", traineeDeleted },
      }),
    }),
  });
  return renderAt(`/programs/${PID}`);
};

describe("deleted trainee account notice (R-13)", () => {
  it("stays at the top of the program screen, including while editing", async () => {
    const { user } = view(true);
    const notice = await screen.findByText(/t@example\.com's account has been deleted/);
    expect(notice.closest("[role=status]")).toHaveClass("sticky");
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByText(/account has been deleted/)).toBeInTheDocument();
  });

  it("is absent for an active trainee", async () => {
    view(false);
    expect(await screen.findByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.queryByText(/account has been deleted/)).not.toBeInTheDocument();
  });

  it("replaces a coach's draft with the read only copy when the trainee left meanwhile (008 US8)", async () => {
    const access = { role: "OWNER" as const, coach: "a@example.com", trainee: "t@example.com" };
    const shown = vi.spyOn(toast, "error");
    let left = false;
    const { user } = await openEditor(program({ access }), {
      [`GET /programs/${PID}`]: () => ({
        body: program({
          access: left ? { ...access, role: "FORMER_COACH", traineeDeleted: true, canCopy: false } : access,
        }),
      }),
      [`PUT /programs/${PID}/content`]: () => ({ status: 403, body: { message: "x" } }),
    });
    await user.click(screen.getByRole("button", { name: "Add week" }));
    left = true;
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/t@example\.com's account has been deleted/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Week 2")).not.toBeInTheDocument());
    expect(shown).toHaveBeenCalledWith("You do not have permission to save the program.");
    for (const name of ["Save changes", "Edit", "Share", "Copy to my programs"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });
});
