// Puts the app in the state each design frame shows (feature 006, T006).
//
// A scene opens a fresh page, does what a person would do to reach the drawn state, and
// names the element its slot geometry is measured from. run.ts screenshots and measures it.
import type { Locator, Page } from "playwright-core";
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
  /** Where the origin element sits in the frame, when the frame draws it with a margin. */
  originAt?: [number, number];
  /** Measure the slots inside the first element this selector matches, not the first on the page. */
  within?: string;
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
/** Create exercise opens over the exercise picker, so it is picked out by its muscle chips. */
const createDialog = '[data-slot="dialog-content"]:has([data-slot="chip"])';

/**
 * The program frames draw Week 1 open with only its first exercise open: the other exercises of
 * the first block, the second block and Week 2 are collapsed.
 */
/** Scrolls so the element sits 120 px below the top of the viewport. */
async function scrollNearTop(page: Page, el: Locator) {
  await el.first().evaluate((node) => window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY - 120));
}

async function collapseAsDrawn(page: Page) {
  const chevron = '[data-slot="chevron"]';
  const exercises = page.locator('[data-slot="block"]').first().locator('[data-slot="exercise-card"]');
  for (let i = (await exercises.count()) - 1; i >= 1; i--) await exercises.nth(i).locator(chevron).first().click();
  const second = page.locator('[data-slot="block"]').nth(1);
  if (await second.count()) await second.locator(chevron).first().click();
  const week2 = page.locator('[data-slot="week-card"]').nth(1);
  if (await week2.count()) await week2.locator(chevron).first().click();
  await settle(page);
}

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
          // The frames show "UL UFB" typed, then the Name field focused or one of the lists open.
          await p.getByRole("dialog").getByLabel("Name").fill("UL UFB");
          if (field) await p.getByRole("dialog").getByLabel(field).click();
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
        act: async (p) => {
          await open(p, owned(), "Week 1");
          await edit(p);
          await collapseAsDrawn(p);
          // The desktop frame also draws the first 1RM pill in its Hover state.
          if (!frame.endsWith("-mobile")) await p.locator('[data-slot="one-rep-max-pill"]').first().hover();
          await settle(p);
        },
      },
      {
        // The frame draws the status menu open under set 2. Scrolled near the top of the
        // viewport first, so the menu has room to open downward as drawn.
        slots: ["status-menu"],
        act: async (p) => {
          const row = p.locator('[data-slot="set-row"]').nth(1);
          await scrollNearTop(p, row);
          const status = row.getByRole("button", { name: /status/i });
          if (await status.count()) await status.first().click();
          await settle(p);
        },
      },
      {
        slots: ["columns-menu"],
        act: async (p) => {
          await p.keyboard.press("Escape");
          const columns = p.getByRole("button", { name: /columns/i }).first();
          await scrollNearTop(p, columns);
          await columns.focus();
          await p.keyboard.press("Enter");
          await settle(p);
        },
      },
    ],
  });
  const view = (frame: string, path: () => string): Scene => ({
    frame,
    who: "trainee",
    afterShare: true,
    steps: [
      {
        act: async (p) => {
          await open(p, path(), "Week 1");
          await collapseAsDrawn(p);
        },
      },
    ],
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
          // The frame draws the card 24 px in from its corner.
          originAt: [24, 24],
          within: emptyOrigin,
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
            // The frame draws the fourth option hovered.
            await p.locator('[data-slot="exercise-option"]').nth(3).hover();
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
          origin: createDialog,
          within: createDialog,
          act: async (p) => {
            await open(p, owned(), "Week 1");
            await edit(p);
            await p.getByRole("button", { name: /add exercise/i }).first().click();
            await p.getByRole("button", { name: /choose exercise/i }).first().click();
            await p.getByRole("button", { name: /create exercise/i }).click();
            // The frame draws the form filled in, with one chosen image and Name focused.
            const form = p.getByRole("dialog", { name: "Create exercise" });
            await form.getByLabel("Equipment").selectOption("barbell");
            await form.getByLabel("Category").selectOption("strength");
            for (const [group, muscles] of [
              ["Primary muscles", ["chest", "triceps"]],
              ["Secondary muscles", ["shoulders"]],
            ] as const) {
              for (const muscle of muscles) {
                await form.getByRole("group", { name: group }).getByRole("button", { name: muscle, exact: true }).click();
              }
            }
            await form.getByLabel("Images").setInputFiles({
              name: "ce920abd-e303-4113-a919-608ccf67a2cb.jpg",
              mimeType: "image/jpeg",
              buffer: Buffer.alloc(184 * 1024),
            });
            await form.getByLabel("Name").fill("Close-Grip Floor Press");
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

// ---- Surfaces with no frame (T062): screenshots only, reviewed by eye. ----

export interface Surface {
  name: string;
  who: "coach" | "anonymous" | "newcomer";
  act: (page: Page) => Promise<void>;
}

const answer = (page: Page, url: RegExp, method: string, status: number) =>
  page.route(url, (route) =>
    route.request().method() === method ? route.fulfill({ status, json: {} }) : route.fallback(),
  );

export function surfaces(ctx: Ctx): Surface[] {
  const program = `/programs/${ctx.seeded.owned}`;
  const content = /\/api\/programs\/[^/]+\/content$/;
  const oneProgram = /\/api\/programs\/[^/]+$/;
  const list = /\/api\/programs$/;
  const click = async (p: Page, name: string) => {
    await p.getByRole("button", { name, exact: true }).first().click();
    await settle(p);
  };
  const coach = (name: string, act: Surface["act"]): Surface => ({ name, who: "coach", act });
  const editing = async (p: Page) => {
    await open(p, program, "Week 1");
    await edit(p);
  };
  const columns = async (p: Page) => {
    await editing(p);
    await p.getByRole("button", { name: "Table columns" }).first().focus();
    await p.keyboard.press("Enter");
    await settle(p);
  };
  const auth = (name: string, path: string, submit?: string): Surface => ({
    name,
    who: "anonymous",
    act: async (p) => {
      await p.goto(path);
      await p.locator('[data-slot="auth-card"]').waitFor();
      if (submit) await p.getByRole("button", { name: submit }).click();
      await settle(p);
    },
  });
  const save = async (p: Page, status: number) => {
    await answer(p, content, "PUT", status);
    await editing(p);
    await click(p, "Save changes");
  };

  return [
    auth("login", "/login"),
    auth("login-errors", "/login", "Log in"),
    auth("signup", "/signup"),
    { name: "list-empty", who: "newcomer", act: (p) => open(p, "/programs", "No programs yet. Create your first one.") },
    coach("list-loading", async (p) => {
      await p.route(list, () => {}); // never answered
      await p.goto("/programs");
      await p.locator('[data-slot="skeleton"]').first().waitFor();
    }),
    coach("list-error", async (p) => {
      await answer(p, list, "GET", 500);
      await p.goto("/programs");
      await p.getByRole("alert").waitFor();
    }),
    coach("program-loading", async (p) => {
      await p.route(oneProgram, () => {});
      await p.goto(program);
      await p.locator('[data-slot="skeleton"]').first().waitFor();
    }),
    coach("program-error", async (p) => {
      await answer(p, oneProgram, "GET", 404);
      await open(p, program, "Back to programs");
    }),
    coach("trainee-deleted-notice", async (p) => {
      await p.route(oneProgram, async (route) => {
        const response = await route.fetch();
        const body = (await response.json()) as { access: object };
        const access = { ...body.access, traineeDeleted: true, trainee: ctx.trainee.email };
        await route.fulfill({ response, json: { ...body, access } });
      });
      await open(p, program, "Week 1");
    }),
    coach("share-dialog", async (p) => {
      await open(p, program, "Week 1");
      await click(p, "Share");
      await p.getByRole("button", { name: /^Revoke / }).first().waitFor();
    }),
    coach("confirm-revoke", async (p) => {
      await open(p, program, "Week 1");
      await click(p, "Share");
      await p.getByRole("button", { name: /^Revoke / }).first().click();
      await settle(p);
    }),
    coach("confirm-delete", async (p) => {
      await open(p, "/programs", "UL UFB");
      await click(p, "Delete UL UFB");
    }),
    coach("add-block-dialog", async (p) => {
      await editing(p);
      await click(p, "Add block");
    }),
    coach("add-day-dialog", async (p) => {
      await editing(p);
      await click(p, "Add day");
    }),
    coach("column-add-dialog", async (p) => {
      await columns(p);
      await click(p, "Add column");
    }),
    coach("column-edit-dialog", async (p) => {
      await columns(p);
      await click(p, "Rename column Reps");
    }),
    coach("unsaved-changes", async (p) => {
      await editing(p);
      await p.getByLabel("Program name").fill("UL UFB (edited)");
      await p.getByRole("link", { name: "Programs" }).click();
      await settle(p);
    }),
    coach("reauth-dialog", (p) => save(p, 401)),
    coach("toast-error", async (p) => {
      await save(p, 500);
      await p.locator("[data-sonner-toast]").waitFor();
      await p.waitForTimeout(800); // until it has slid in
    }),
  ];
}
