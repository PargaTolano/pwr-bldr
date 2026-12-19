// Puts the app in the state each design frame shows (feature 006, T006).
//
// A scene opens a fresh page, does what a person would do to reach the drawn state, and
// names the element its slot geometry is measured from. run.ts screenshots and measures it.
import type { Page } from "playwright-core";
import type { Seeded, Session } from "./seed";

export interface Ctx {
  base: string;
  coach: Session;
  trainee: Session;
  seeded: Seeded;
  /** The trainee's coached copy of "UL UFB", once shared. */
  ulCoached?: string;
}

export interface Step {
  /** Slots measured after this step; all of the frame's slots when missing. */
  slots?: string[];
  /** Selector of the element slot geometry is measured from; the document when missing. */
  origin?: string;
  act: (page: Page) => Promise<void>;
}

export interface Scene {
  frame: string;
  who: "coach" | "trainee";
  /** Runs before the list frames are captured when false. */
  afterShare?: boolean;
  steps: Step[];
}

const settle = (page: Page) => page.waitForTimeout(400);

async function open(page: Page, path: string, ready: string) {
  await page.goto(path);
  await page.getByText(ready, { exact: true }).first().waitFor();
  await settle(page);
}

async function edit(page: Page) {
  const button = page.getByRole("button", { name: "Edit", exact: true });
  if (await button.count()) await button.click();
  await settle(page);
}

const dialogOrigin = '[data-slot="dialog-content"]';

function listScenes(): Scene[] {
  const list = (frame: string): Scene => ({
    frame,
    who: "coach",
    steps: [{ act: (p) => open(p, "/programs", "UL UFB") }],
  });
  const newProgram = (frame: string, field?: string): Scene => ({
    frame,
    who: "coach",
    steps: [
      {
        origin: dialogOrigin,
        act: async (p) => {
          await open(p, "/programs", "UL UFB");
          await p.getByRole("button", { name: "New program" }).first().click();
          await p.getByRole("dialog").waitFor();
          if (field) await p.getByRole("dialog").getByLabel(field).focus();
          await settle(p);
        },
      },
    ],
  });
  return [
    list("program-list"),
    list("program-list-mobile"),
    newProgram("dialog-new-program"),
    newProgram("dialog-new-program-units-open", "Units"),
    newProgram("dialog-new-program-day-labels-open", "Day labels"),
  ];
}

function programScenes(ctx: Ctx): Scene[] {
  const owned = () => `/programs/${ctx.seeded.owned}`;
  const editor = (frame: string): Scene => ({
    frame,
    who: "coach",
    afterShare: true,
    steps: [
      {
        slots: undefined,
        act: async (p) => {
          await open(p, owned(), "Week 1");
          await edit(p);
          const status = p.locator('[data-slot="set-row"]').nth(1).getByRole("button", { name: /status/i });
          if (await status.count()) await status.first().click();
          await settle(p);
        },
      },
      {
        slots: ["columns-menu"],
        act: async (p) => {
          await p.keyboard.press("Escape");
          await p.getByRole("button", { name: /columns/i }).first().click();
          await settle(p);
        },
      },
    ],
  });
  const view = (frame: string, path: () => string): Scene => ({
    frame,
    who: "trainee",
    afterShare: true,
    steps: [{ act: (p) => open(p, path(), "Week 1") }],
  });
  const emptyOrigin = '[data-slot="exercise-card"][data-empty]';
  return [
    editor("program-editor"),
    editor("program-editor-mobile"),
    {
      frame: "exercise-empty",
      who: "coach",
      afterShare: true,
      steps: [
        {
          origin: emptyOrigin,
          act: async (p) => {
            await open(p, owned(), "Week 1");
            await edit(p);
            await p.getByRole("button", { name: /add exercise/i }).first().click();
            await p.locator(emptyOrigin).first().scrollIntoViewIfNeeded();
            await settle(p);
          },
        },
      ],
    },
    {
      frame: "dialog-choose-exercise",
      who: "coach",
      afterShare: true,
      steps: [
        {
          origin: dialogOrigin,
          act: async (p) => {
            await open(p, owned(), "Week 1");
            await edit(p);
            await p.getByRole("button", { name: /add exercise/i }).first().click();
            await p.getByRole("button", { name: /choose exercise/i }).first().click();
            await p.getByRole("dialog").waitFor();
            await settle(p);
          },
        },
      ],
    },
    {
      frame: "dialog-create-exercise",
      who: "coach",
      afterShare: true,
      steps: [
        {
          origin: dialogOrigin,
          act: async (p) => {
            await open(p, owned(), "Week 1");
            await edit(p);
            await p.getByRole("button", { name: /add exercise/i }).first().click();
            await p.getByRole("button", { name: /choose exercise/i }).first().click();
            await p.getByRole("button", { name: /create exercise/i }).click();
            await settle(p);
          },
        },
      ],
    },
    {
      frame: "dialog-exercise-details",
      who: "coach",
      afterShare: true,
      steps: [
        {
          origin: dialogOrigin,
          act: async (p) => {
            await open(p, owned(), "Week 1");
            await p.getByRole("button", { name: "Wide-Grip Barbell Bench Press", exact: true }).first().click();
            await p.getByRole("dialog").waitFor();
            await settle(p);
          },
        },
      ],
    },
    view("program-trainee", () => `/programs/${ctx.ulCoached}`),
    view("program-trainee-mobile", () => `/programs/${ctx.ulCoached}`),
    view("program-view-copy", owned),
    view("program-view-copy-mobile", owned),
  ];
}

export function scenes(ctx: Ctx): Scene[] {
  return [...listScenes(), ...programScenes(ctx)];
}
