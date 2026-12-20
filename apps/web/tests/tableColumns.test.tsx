import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { block, openEditor, program, uid } from "./helpers";

const saved = () =>
  program({ weeks: [{ id: uid(20), days: [{ id: uid(21), type: "TRAINING", blocks: [block()] }] }] });

const open = async () => {
  const editor = await openEditor(saved());
  await editor.user.click(screen.getByRole("button", { name: "Table columns" }));
  return editor;
};

describe("table columns menu (FR-022)", () => {
  it("lists every column type with a Show checkbox, and drag handles for shown ones", async () => {
    await open();
    expect(screen.getByText("Drag to reorder. Log actual adds a Done column.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Show Reps" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Show Power" })).not.toBeChecked();
    expect(screen.getAllByRole("checkbox", { name: /^Show / })).toHaveLength(8);
    expect(screen.getByRole("button", { name: /Drag.*column Reps/ })).toBeInTheDocument();
  });

  it("shows a column when its box is ticked and confirms before hiding one", async () => {
    const { user } = await open();
    await user.click(screen.getByRole("checkbox", { name: "Show Power" }));
    expect(screen.getByRole("checkbox", { name: "Show Power" })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Show Power" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Remove column" }));
    expect(screen.queryByRole("columnheader", { name: "Power (W)" })).not.toBeInTheDocument();
  });
});
