// Puts the app in the state each 009 design frame shows (feature 009, T004,
// contracts/ui.md "Visual check"), and the surfaces compared by eye. A scene opens a fresh page and
// does what a person would do.
import type { Page } from "playwright-core";
import type { Step } from "./capture";
import { CARDS, PEOPLE, type Seeded009, TOTAL_PUBLIC, type Who } from "./seed009";

export interface Scene009 {
  frame: string;
  who: Who;
  steps: Step[];
}

const settle = (page: Page) => page.waitForTimeout(500);
const HEADER = '[data-slot="program-header"]';
const DIALOG = '[data-slot="dialog-content"]';

async function ready(page: Page, text: string | RegExp) {
  await page.getByText(text).filter({ visible: true }).first().waitFor();
  await page.evaluate("document.fonts.ready");
  await settle(page);
}

async function open(page: Page, path: string, text: string | RegExp) {
  await page.goto(path);
  await ready(page, text);
}

const press = async (page: Page, name: string | RegExp) => {
  await page.getByRole("button", { name }).filter({ visible: true }).first().click();
  await settle(page);
};

// ---- Hub ----

const hub = (page: Page) => open(page, "/hub", `${TOTAL_PUBLIC} public programs`);
const filtered = (tags: string[], count: number) => (page: Page) =>
  open(page, `/hub?${tags.map((t) => `tag=${encodeURIComponent(t)}`).join("&")}&sort=stars`, `${count} of ${TOTAL_PUBLIC} public programs`);
const TWO = ["Hypertrophy", "Upper/lower"];
const both = filtered(TWO, CARDS.filter((c) => TWO.every((t) => c.tags.includes(t))).length);
const typeTag = async (page: Page, text: string) => {
  await page.getByRole("combobox", { name: /tag/i }).first().fill(text);
  // Not any option: the unit selects have hidden ones.
  await page.getByRole("listbox", { name: "Tags on the Hub" }).waitFor();
  await settle(page);
};

// ---- Public profile ----

const profile = (handle: string) => async (page: Page) => {
  await page.goto(`/@${handle}`);
  await page.getByRole("heading", { level: 1 }).waitFor();
  await ready(page, `@${handle}`);
};
const loadingProfile = async (page: Page) => {
  await page.route("**/api/profiles/*", () => {});
  await page.goto("/@coach");
  await page.locator('[data-slot="skeleton"]').filter({ visible: true }).nth(1).waitFor();
  await ready(page, "Featured programs");
};
const acceptDialog = async (page: Page) => {
  await open(page, "/trainees", "Coaching requests");
  await press(page, /^Accept/);
  await page.locator(DIALOG).waitFor();
};

// ---- Program ----

const view = (id: string) => (page: Page) => open(page, `/programs/${id}`, "UL UFB");
const edit = async (page: Page, id: string) => {
  await view(id)(page);
  await press(page, "Edit");
  await ready(page, "Save changes");
};
const visibilitySelect = async (page: Page) => {
  await page.getByRole("button", { name: /^Visibility/ }).click();
  await page.getByText("Program visibility").waitFor();
  await settle(page);
};
const addTags = async (page: Page, tags: string[]) => {
  const field = page.getByRole("combobox", { name: /tag/i }).first();
  for (const tag of tags) {
    await field.fill(tag);
    await field.press(",");
  }
  await settle(page);
};

const at = (origin: string, act: Step["act"]): Step[] => [{ act, origin }];
const just = (act: Step["act"]): Step[] => [{ act }];

export function scenes009(s: Seeded009): { hub: Scene009[]; profile: Scene009[]; programs: Scene009[] } {
  const scene = (frame: string, who: Who, steps: Step[]): Scene009 => ({ frame, who, steps });
  return {
    hub: [
      scene("hub", "coach", just(hub)),
      scene("hub-mobile", "coach", just(hub)),
      scene("hub-filtered", "coach", just(both)),
      scene("hub-filtered-mobile", "coach", just(both)),
      scene("hub-tag-menu", "coach", just(async (p) => {
        await both(p);
        await typeTag(p, "pow");
      })),
      scene("hub-empty", "coach", just(filtered([...TWO, "Conditioning"], 0))),
    ],
    profile: [
      scene("profile", "visitor", just(profile("coach"))),
      scene("profile-mobile", "visitor", just(profile("coach"))),
      scene("profile-loading", "visitor", just(loadingProfile)),
      scene("profile-loading-mobile", "visitor", just(loadingProfile)),
    ],
    programs: [
      scene("program-editor", "coach", just((p) => edit(p, s.draft))),
      scene("program-editor-mobile", "coach", just((p) => edit(p, s.draft))),
      scene("program-owner-view", "coach", just(view(s.published))),
      scene("program-owner-view-mobile", "coach", just(view(s.published))),
      scene("program-visitor", "visitor", just(view(s.published))),
      scene("program-visitor-mobile", "visitor", just(view(s.published))),
      // The frame draws the select open under the viewing header; the app offers it while editing.
      scene("state-owner-private", "coach", at(HEADER, async (p) => {
        await edit(p, s.bare);
        await visibilitySelect(p);
      })),
      scene("state-visitor-rating", "visitor", at(HEADER, async (p) => {
        await view(s.plain)(p);
        await press(p, "Rate");
      })),
      scene("state-visitor-rated", "rater", at(HEADER, async (p) => {
        await view(s.plain)(p);
        await press(p, /^Your rating/);
      })),
      scene("state-shared-private", "viewer", at(HEADER, view(s.shared))),
      scene("state-trainee-coached", "trainee", at(HEADER, view(s.coached))),
      scene("state-coaching-ended", "former", at(HEADER, view(s.ended))),
      scene("dialog-make-private", "coach", at(DIALOG, async (p) => {
        await edit(p, s.published);
        await visibilitySelect(p);
        await p.getByRole("menuitemradio", { name: /^Private/ }).click();
        await press(p, "Save changes");
        await ready(p, "Make UL UFB private?");
      })),
      scene("dialog-end-coaching", "coach", at(DIALOG, async (p) => {
        await view(s.coached)(p);
        await press(p, "Share");
        await press(p, `Revoke ${PEOPLE.trainee}`);
        await ready(p, "End coaching?");
      })),
      scene("tags-empty", "coach", just((p) => edit(p, s.bare))),
      scene("tags-typing", "coach", just(async (p) => {
        await edit(p, s.bare);
        await addTags(p, TWO);
        await typeTag(p, "pow");
      })),
      scene("tags-full", "coach", just(async (p) => {
        await edit(p, s.bare);
        await addTags(p, [...TWO, "Intermediate", "4 days", "Volume"]);
      })),
      scene("sidenav-states", "coach", just((p) => open(p, "/programs", "Programs"))),
      scene("nav-drawer", "coach", [
        {
          within: '[data-slot="nav-drawer"]',
          act: async (p) => {
            await open(p, "/programs", "Programs");
            await press(p, "Open navigation");
            await p.locator('[data-slot="nav-drawer"]').waitFor();
            await settle(p);
          },
        },
      ]),
    ],
  };
}

/** No frame draws these (FR-071): screenshots at 1440 and 390 px, for review by eye. */
export function undrawn009(s: Seeded009): { name: string; who: Who; act: Step["act"] }[] {
  return [
    { name: "description-field", who: "coach", act: (p) => edit(p, s.draft) },
    { name: "visitor-program", who: "visitor", act: view(s.published) },
    {
      name: "end-coaching-trainee",
      who: "trainee",
      act: async (p) => {
        await view(s.coached)(p);
        await press(p, "End coaching");
        await ready(p, "End coaching?");
      },
    },
    {
      name: "hub-loading",
      who: "coach",
      act: async (p) => {
        await p.route("**/api/hub/programs*", () => {});
        await open(p, "/hub", "Hub");
      },
    },
    { name: "hub-by-user", who: "visitor", act: (p) => open(p, "/hub?by=coach", "Programs by @coach") },
    { name: "profile-not-a-coach", who: "visitor", act: profile("liftlab") },
    { name: "profile-own", who: "coach", act: profile("coach") },
    { name: "profile-request-sent", who: "viewer", act: profile("coach") },
    { name: "profile-not-found", who: "visitor", act: (p) => open(p, "/@nobody", "Profile not found") },
    {
      name: "profile-all-reviews",
      who: "visitor",
      act: async (p) => {
        await profile("coach")(p);
        await press(p, "See all 23 reviews");
        await p.locator('[data-slot="reviews"]').scrollIntoViewIfNeeded();
      },
    },
    {
      name: "review-edit",
      who: "trainee",
      act: async (p) => {
        await profile("coach")(p);
        await press(p, "Edit your review");
        await p.locator(DIALOG).waitFor();
      },
    },
    { name: "coaching-requests", who: "coach", act: (p) => open(p, "/trainees", "Coaching requests") },
    { name: "coaching-requests-only", who: "former", act: (p) => open(p, "/trainees", "Coaching requests") },
    { name: "accept-request", who: "coach", act: acceptDialog },
    {
      name: "hub-error",
      who: "coach",
      act: async (p) => {
        await p.route("**/api/hub/programs*", (r) => r.fulfill({ status: 500, json: { message: "Something went wrong." } }));
        await open(p, "/hub", "Hub");
        await p.getByRole("alert").first().waitFor();
      },
    },
  ];
}
