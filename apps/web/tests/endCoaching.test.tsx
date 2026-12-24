import type { ProgramContent } from "@pwr-bldr/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { mockApi, PID, program, renderAt, session, uid } from "./helpers";

const trainee = program({
  access: { role: "TRAINEE", coach: "coach@example.com", trainee: "a@example.com", canCopy: false },
});
const ended = program({
  access: { role: "OWNER", coach: null, trainee: null, canCopy: true, coachingEnded: { coach: "@coach" } },
});
const owned = program({ access: { role: "OWNER", coach: null, trainee: null, canCopy: true } });

function open(first: ProgramContent, handlers: Parameters<typeof mockApi>[0] = {}) {
  let current = first;
  const calls = mockApi({
    ...session,
    [`GET /programs/${PID}`]: () => ({ body: current }),
    [`POST /programs/${PID}/coaching/end`]: () => {
      current = ended;
      return { body: { newOwnerEmail: "a@example.com" } };
    },
    [`POST /programs/${PID}/coaching/dismiss-notice`]: () => {
      current = owned;
      return { status: 204 };
    },
    ...handlers,
  });
  return { calls, ...renderAt(`/programs/${PID}`) };
}

const notice = () => screen.queryByText("Coaching ended. This program is yours now.");

describe("the trainee ends coaching (009 FR-032)", () => {
  it("confirms first, then shows the program as theirs", async () => {
    const { user, calls } = open(trainee);
    await user.click(await screen.findByRole("button", { name: "End coaching" }));
    const dialog = await screen.findByRole("alertdialog", { name: "End coaching?" });
    expect(dialog).toHaveTextContent(
      "This program becomes yours and coach@example.com loses access to it.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(calls).not.toContain(`POST /programs/${PID}/coaching/end`);

    await user.click(screen.getByRole("button", { name: "End coaching" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "End coaching" }));
    expect(await screen.findByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(notice()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "End coaching" })).not.toBeInTheDocument();
  });

  it("says that coaching has already ended", async () => {
    const error = vi.spyOn(toast, "error");
    const { user } = open(trainee, {
      [`POST /programs/${PID}/coaching/end`]: () => ({
        status: 409,
        body: { message: "Coaching has already ended.", code: "COACHING_ENDED" },
      }),
    });
    await user.click(await screen.findByRole("button", { name: "End coaching" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "End coaching" }));
    await waitFor(() => expect(error).toHaveBeenCalledWith("Coaching has already ended."));
  });
});

describe("the coach ends coaching (009 FR-033)", () => {
  it("uses the drawn wording", async () => {
    const { user } = open(program({ access: { role: "OWNER", coach: "a@example.com", trainee: "t@example.com" } }), {
      [`GET /programs/${PID}/shares`]: () => ({
        body: [{ id: uid(71), programId: PID, recipientEmail: "t@example.com", level: "TRAINEE", createdAt: "" }],
      }),
    });
    await user.click(await screen.findByRole("button", { name: "Share" }));
    await user.click(await screen.findByRole("button", { name: "Revoke t@example.com" }));
    const dialog = await screen.findByRole("alertdialog", { name: "End coaching?" });
    expect(dialog).toHaveTextContent(
      "t@example.com becomes the owner of this copy and you lose access to it. They can edit and copy it, even though it is private. Unsaved edits are lost.",
    );
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
});

describe("the coaching ended notice (009 FR-035)", () => {
  it("stays until dismissed", async () => {
    const { user, calls } = open(ended);
    expect(await screen.findByText(/@coach no longer has access/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(notice()).not.toBeInTheDocument());
    expect(calls).toContain(`POST /programs/${PID}/coaching/dismiss-notice`);
  });
});

describe("a former coach (009 FR-037)", () => {
  it("reads the program under the deleted-trainee notice, with no actions", async () => {
    open(
      program({
        access: {
          role: "FORMER_COACH",
          coach: "a@example.com",
          trainee: "t@example.com",
          traineeDeleted: true,
          canCopy: false,
        },
      }),
    );
    expect(await screen.findByText(/t@example\.com's account has been deleted/)).toBeInTheDocument();
    for (const name of ["Edit", "Share", "Copy to my programs", "End coaching", "Rate"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it("cannot duplicate or delete the kept copy from the list", async () => {
    mockApi({
      ...session,
      "GET /programs": () => ({
        body: [
          {
            id: PID,
            name: "Kept",
            unitSystem: "METRIC",
            relation: "COACHED",
            level: null,
            trainee: "t@example.com",
            coach: "a@example.com",
            readOnly: true,
            updatedAt: "2026-12-01T10:00:00.000Z",
          },
        ],
      }),
    });
    renderAt("/programs");
    expect(await screen.findByRole("link", { name: "Kept" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Kept/ })).not.toBeInTheDocument();
  });
});
