import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, PID, program, renderAt, session } from "./helpers";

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
});
