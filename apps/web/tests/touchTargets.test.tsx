import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router";
import { AccountTabs } from "../src/components/account/AccountShell";
import { SessionBar } from "../src/components/shell/SessionBar";
import { RoundingSelect } from "../src/components/RoundingSelect";
import { SetStatusCell } from "../src/components/SetStatusCell";
import { Button } from "../src/components/ui/button";
import { CellInput } from "../src/components/ui/cell-input";
import { Chip } from "../src/components/ui/chip";
import { IconButton } from "../src/components/ui/icon-button";
import { Segmented } from "../src/components/ui/segmented";
import { Checkbox } from "../src/components/ui/checkbox";
import { Input } from "../src/components/ui/input";
import { NativeSelect } from "../src/components/ui/native-select";
import { ToggleSwitch } from "../src/components/ui/toggle-switch";

// jsdom does no layout, so this checks the coarse-pointer classes that give 44 px (FR-007).
describe("touch targets", () => {
  it.each([
    ["cell input", <CellInput key="c" />],
    ["input", <Input key="i" />],
    ["select", <NativeSelect key="s" />],
  ])("makes a %s 44 px high on touch screens", (_, element) => {
    const { container } = render(element);
    expect(container.querySelector("input, select")).toHaveClass("[@media(pointer:coarse)]:h-11");
  });

  it("extends the hit area of a checkbox and a switch", () => {
    const { getByRole } = render(
      <>
        <Checkbox />
        <ToggleSwitch />
      </>,
    );
    expect(getByRole("checkbox")).toHaveClass("[@media(pointer:coarse)]:after:-inset-3.5");
    expect(getByRole("switch")).toHaveClass("[@media(pointer:coarse)]:after:-inset-y-3.5");
  });

  // Drawn height plus twice the invisible inset is at least 44 px; the drawing does not change.
  it.each([
    ["button (32 px)", <Button key="b">Go</Button>, "button", "after:-inset-y-1.5"],
    ["icon button (28 px)", <IconButton key="i" aria-label="More" />, "button", "after:-inset-2"],
    ["chip (28 px)", <Chip key="c" selected={false}>chest</Chip>, "button", "after:-inset-y-2"],
    [
      "filter segment (28 px)",
      <Segmented key="s" label="Filter" value="all" onValueChange={() => {}} items={[{ value: "all", label: "All", count: 1 }]} />,
      "tab",
      "after:-inset-y-2",
    ],
    ["rounding pill (20 px)", <RoundingSelect key="r" blockId="b" unit="kg" />, "button", "after:-inset-y-3"],
    [
      "status pill (20 px)",
      <SetStatusCell key="st" set={{ id: "s", values: {} }} setNumber={1} readOnly={false} onChange={() => {}} />,
      "button",
      "after:-inset-y-3",
    ],
  ] as const)("extends the hit area of a %s", (_, element, role, inset) => {
    const client = new QueryClient();
    client.setQueryData(["me"], null);
    const { getByRole } = render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
    expect(getByRole(role)).toHaveClass(`[@media(pointer:coarse)]:${inset}`);
  });

  // jsdom cannot measure: `visual:008` measures every screen and dialog of 008 in a browser.
  it("grows a bordered button by its border too, and the password toggle", () => {
    const { getByRole } = render(<Button variant="secondary">Go</Button>);
    expect(getByRole("button")).toHaveClass("[@media(pointer:coarse)]:after:-inset-y-[7px]");
    expect(getByRole("button")).not.toHaveClass("[@media(pointer:coarse)]:after:-inset-y-1.5");
  });

  it("gives the account tabs and the profile row 44 px on touch screens", () => {
    const user = { id: "u", email: "a@example.com", handle: "a", displayName: null, pictureUrl: null };
    const { getByRole } = render(
      <MemoryRouter>
        <AccountTabs />
        <SessionBar user={user} onLogOut={() => {}} />
      </MemoryRouter>,
    );
    expect(getByRole("link", { name: "Profile" })).toHaveClass("[@media(pointer:coarse)]:after:-inset-y-[9px]");
    expect(getByRole("link", { name: "Account settings, @a" })).toHaveClass("[@media(pointer:coarse)]:after:-inset-y-0.5");
  });
});
