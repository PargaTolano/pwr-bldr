import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { openEditor, SQUAT, uid, withExercises } from "./helpers";

const NEW = uid(903);

async function openPicker(create: (body: FormData) => { status?: number; body?: unknown }) {
  const view = await openEditor(withExercises([]), {
    "GET /exercises": () => ({
      body: [
        { id: SQUAT, name: "Barbell Squat", equipment: "barbell", custom: false },
        { id: uid(904), name: "Barbell Squat", equipment: null, custom: true },
      ],
    }),
    "POST /exercises": create,
  });
  await view.user.click(screen.getByRole("button", { name: "Add exercise" }));
  await view.user.click(screen.getByRole("button", { name: "Choose exercise" }));
  return view;
}

const created = () => ({ status: 201, body: { id: NEW, name: "Zercher Squat" } });
const openForm = async (user: Awaited<ReturnType<typeof openPicker>>["user"]) => {
  await user.click(screen.getByRole("button", { name: "Create exercise" }));
  return screen.getByRole("dialog", { name: "Create exercise" });
};
const file = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type });

describe("create exercise", () => {
  it("tells same-named results apart and offers their details", async () => {
    await openPicker(created);
    expect(await screen.findByRole("button", { name: /Barbell Squat.*barbell/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Barbell Squat.*Custom/ })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Details of Barbell Squat" })).toHaveLength(2);
  });

  it("opens with the name field focused", async () => {
    const { user } = await openPicker(created);
    const dialog = await openForm(user);
    expect(within(dialog).getByLabelText("Name")).toHaveFocus();
  });

  it("requires a name", async () => {
    const { user, calls } = await openPicker(created);
    const dialog = await openForm(user);
    await user.click(within(dialog).getByRole("button", { name: "Create exercise" }));
    expect(await within(dialog).findByText("Name the exercise.")).toBeInTheDocument();
    expect(calls).not.toContain("POST /exercises");
  });

  it("selects the new exercise and closes both dialogs", async () => {
    let sent: unknown;
    const { user } = await openPicker((body) => {
      sent = JSON.parse(body.get("data") as string);
      return created();
    });
    const dialog = await openForm(user);
    await user.type(within(dialog).getByLabelText("Name"), "Zercher Squat");
    await user.type(within(dialog).getByLabelText("Instructions"), "Brace{enter}{enter}Squat");
    await user.selectOptions(within(dialog).getByLabelText("Equipment"), "barbell");
    await user.click(within(dialog).getAllByRole("button", { name: "quadriceps" })[0]!);
    await user.click(within(dialog).getByRole("button", { name: "Create exercise" }));
    expect(await screen.findByRole("button", { name: "Zercher Squat" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(sent).toMatchObject({
      name: "Zercher Squat",
      instructions: ["Brace", "Squat"],
      equipment: "barbell",
      level: null,
      primaryMuscles: ["quadriceps"],
      secondaryMuscles: [],
    });
  });

  it("lists chosen images, sends them in order and lets them be removed", async () => {
    let names: string[] = [];
    const { user } = await openPicker((body) => {
      names = body.getAll("images").map((image) => (image as File).name);
      return created();
    });
    const dialog = await openForm(user);
    await user.type(within(dialog).getByLabelText("Name"), "Zercher Squat");
    await user.upload(within(dialog).getByLabelText("Images"), [
      file("a.png", "image/png"),
      file("b.jpg", "image/jpeg"),
      file("c.gif", "image/gif"),
    ]);
    await user.click(within(dialog).getByRole("button", { name: "Remove image b.jpg" }));
    await user.click(within(dialog).getByRole("button", { name: "Create exercise" }));
    await screen.findByRole("button", { name: "Zercher Squat" });
    expect(names).toEqual(["a.png", "c.gif"]);
  });

  it.each([
    ["a wrong type", file("notes.txt", "text/plain")],
    ["a file over 5 MB", file("big.png", "image/png", 5 * 1024 * 1024 + 1)],
  ])("refuses %s and keeps the other fields", async (_, chosen) => {
    const { user } = await openPicker(created);
    const dialog = await openForm(user);
    await user.type(within(dialog).getByLabelText("Name"), "Zercher Squat");
    fireEvent.change(within(dialog).getByLabelText("Images"), { target: { files: [chosen] } });
    expect(within(dialog).getByText(/JPEG, PNG, WebP or GIF images of at most 5 MB/)).toBeInTheDocument();
    expect(within(dialog).queryByText(chosen.name)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText("Name")).toHaveValue("Zercher Squat");
  });
});
