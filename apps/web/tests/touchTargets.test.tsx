import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CellInput } from "../src/components/ui/cell-input";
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
});
