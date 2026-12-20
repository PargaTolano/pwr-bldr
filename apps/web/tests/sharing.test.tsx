import type { ProgramRole } from "@pwr-bldr/shared";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, PID, program, renderAt, session, uid } from "./helpers";

const as = (role: ProgramRole, coach: string | null = null, trainee: string | null = null) =>
  program({ access: { role, coach, trainee } });

function open(saved = as("OWNER"), handlers: Parameters<typeof mockApi>[0] = {}) {
  const calls = mockApi({
    ...session,
    [`GET /programs/${PID}`]: () => ({ body: saved }),
    [`GET /programs/${PID}/shares`]: () => ({
      body: [
        { id: uid(70), programId: PID, recipientEmail: "ben@example.com", level: "FULL", createdAt: "" },
        { id: uid(71), programId: PID, recipientEmail: "ana@example.com", level: "TRAINEE", createdAt: "" },
      ],
    }),
    ...handlers,
  });
  return { ...renderAt(`/programs/${PID}`), calls };
}

describe("sharing", () => {
  it("offers Share to the owner in viewing mode only (FR-002)", async () => {
    const { user } = open();
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
  });

  it.each(["FULL", "VIEW_COPY", "TRAINEE"] as const)("never offers Share to %s", async (role) => {
    open(as(role));
    await screen.findByRole("heading", { name: "Strength" });
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
  });

  it("shows Edit only to owners and full recipients", async () => {
    open(as("VIEW_COPY"));
    await screen.findByRole("heading", { name: "Strength" });
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy to my programs" })).toBeInTheDocument();
  });

  it("hides Edit and Copy from trainees and names the coach", async () => {
    open(as("TRAINEE", "coach@example.com", "ana@example.com"));
    await screen.findByRole("heading", { name: "Strength" });
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy to my programs" })).not.toBeInTheDocument();
    expect(screen.getByText(/Coached by coach@example.com/)).toBeInTheDocument();
  });

  it("shows server errors under the email field and lists current shares", async () => {
    const { user } = open(as("OWNER"), {
      [`POST /programs/${PID}/shares`]: () => ({
        status: 400,
        body: { message: "Please check the highlighted fields.", fieldErrors: { email: ["No active account uses this email."] } },
      }),
    });
    await user.click(await screen.findByRole("button", { name: "Share" }));
    const dialog = screen.getByRole("dialog", { name: "Share program" });
    expect(await within(dialog).findByText(/ben@example.com/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Email"), "nobody@example.com");
    await user.click(within(dialog).getByRole("button", { name: "Share" }));
    expect(await within(dialog).findByText("No active account uses this email.")).toBeInTheDocument();
  });

  it("asks before ending coaching and leaves the program afterwards", async () => {
    const { user, router, calls } = open(as("OWNER", "owner@example.com", "ana@example.com"), {
      [`DELETE /programs/${PID}/shares/${uid(71)}`]: () => ({ body: { newOwnerEmail: "ana@example.com" } }),
    });
    await user.click(await screen.findByRole("button", { name: "Share" }));
    await user.click(await screen.findByRole("button", { name: "Revoke ana@example.com" }));
    const confirm = screen.getByRole("alertdialog");
    expect(confirm).toHaveTextContent("ana@example.com becomes the owner of this copy");
    await user.click(within(confirm).getByRole("button", { name: "End coaching" }));
    await screen.findByRole("heading", { name: "Programs" });
    expect(router.state.location.pathname).toBe("/programs");
    expect(calls).toContain(`DELETE /programs/${PID}/shares/${uid(71)}`);
  });

  it("copies a program into the user's own list", async () => {
    const copyId = uid(300);
    const { user, router } = open(as("VIEW_COPY"), {
      [`POST /programs/${PID}/copy`]: () => ({ status: 201, body: { id: copyId } }),
      [`GET /programs/${copyId}`]: () => ({ body: program({ id: copyId, name: "Mine" }) }),
    });
    await user.click(await screen.findByRole("button", { name: "Copy to my programs" }));
    await screen.findByRole("heading", { name: "Mine" });
    expect(router.state.location.pathname).toBe(`/programs/${copyId}`);
  });

  it("explains lost access", async () => {
    mockApi({ ...session });
    renderAt(`/programs/${PID}`);
    expect(await screen.findByText("You no longer have access to this program.")).toBeInTheDocument();
  });
});
