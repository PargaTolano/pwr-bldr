import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { TopBar } from "../src/components/TopBar";

describe("TopBar", () => {
  it("shows brand, section, email and Log out", () => {
    render(<MemoryRouter><TopBar email="coach@example.test" onLogOut={() => {}} /></MemoryRouter>);
    expect(screen.getByText("pwr-bldr")).toBeInTheDocument();
    expect(screen.getByText("Programs")).toBeInTheDocument();
    expect(screen.getByText("coach@example.test")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });

  it("calls onLogOut when Log out is pressed", async () => {
    const onLogOut = vi.fn();
    render(<MemoryRouter><TopBar email="coach@example.test" onLogOut={onLogOut} /></MemoryRouter>);
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(onLogOut).toHaveBeenCalledOnce();
  });
});
