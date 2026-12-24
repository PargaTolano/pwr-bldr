import type { ProgramRole } from "@pwr-bldr/shared";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, PID, program, renderAt, session } from "./helpers";

async function open(role: ProgramRole, canCopy: boolean, visibility: "PUBLIC" | "PRIVATE" = "PRIVATE") {
  const coach = role === "TRAINEE" ? "coach@example.com" : null;
  mockApi({
    ...session,
    [`GET /programs/${PID}`]: () => ({
      body: program({ visibility, access: { role, coach, trainee: null, canCopy } }),
    }),
  });
  renderAt(`/programs/${PID}`);
  await screen.findByRole("heading", { name: "Strength" });
}

const button = () => screen.queryByRole("button", { name: "Copy to my programs" });
const notice = () => document.querySelector('[data-slot="notice"]');

describe("copying (009 R-06)", () => {
  it.each([
    ["OWNER", "PRIVATE"],
    ["VISITOR", "PUBLIC"],
    ["VIEW_COPY", "PUBLIC"],
    ["FULL", "PUBLIC"],
  ] as const)("offers the copy to %s of a %s program", async (role, visibility) => {
    await open(role, true, visibility);
    expect(button()).toBeInTheDocument();
    expect(notice()).toBeNull();
  });

  it.each(["VIEW_COPY", "FULL"] as const)("says why %s cannot copy a private program", async (role) => {
    await open(role, false);
    expect(button()).not.toBeInTheDocument();
    expect(notice()).toHaveTextContent("Copying is off");
    expect(notice()).toHaveTextContent("The owner keeps this program private, so only they can copy it.");
  });

  it("tells a trainee that copying is off while they are coached", async () => {
    await open("TRAINEE", false);
    expect(button()).not.toBeInTheDocument();
    expect(notice()).toHaveTextContent("Copying is off while you are coached");
    expect(notice()).toHaveTextContent("When coaching ends, this program becomes yours and you can copy it.");
  });

  it("shows a former coach neither button nor notice", async () => {
    await open("FORMER_COACH", false);
    expect(button()).not.toBeInTheDocument();
    expect(notice()).toBeNull();
  });
});
