import type { ProgramRole } from "@pwr-bldr/shared";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, openEditor, PID, program, renderAt, session } from "./helpers";

const viewAs = (role: ProgramRole, coach: string | null = null) => {
  mockApi({
    ...session,
    [`GET /programs/${PID}`]: () => ({ body: program({ access: { role, coach, trainee: null } }) }),
  });
  return renderAt(`/programs/${PID}`);
};

describe("program header by mode (FR-016)", () => {
  it("shows Discard and Save changes while editing, with day labeling", async () => {
    await openEditor(program());
    expect(screen.getByRole("button", { name: "Discard" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Day labels" })).toBeInTheDocument();
  });

  it("shows Share, Copy to my programs and Edit to an owner viewing", async () => {
    const { user } = viewAs("OWNER");
    expect(await screen.findByRole("button", { name: "Share" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy to my programs" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });

  it("hides Share from a full-access viewer", async () => {
    viewAs("FULL");
    expect(await screen.findByRole("button", { name: "Copy to my programs" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
  });

  it("shows no actions to a trainee and names the coach", async () => {
    viewAs("TRAINEE", "coach@example.com");
    expect(await screen.findByText("Program · Coached by coach@example.com")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy to my programs" })).not.toBeInTheDocument();
  });

  it("shows only Copy to my programs to a view-and-copy recipient", async () => {
    viewAs("VIEW_COPY");
    expect(await screen.findByRole("button", { name: "Copy to my programs" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("keeps the weight and distance unit selectors in every mode", async () => {
    viewAs("TRAINEE");
    expect(await screen.findByRole("combobox", { name: "Weight unit" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Distance unit" })).toBeInTheDocument();
  });
});
