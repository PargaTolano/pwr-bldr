import type { HubProgramList, ProgramContent, ProgramRole } from "@pwr-bldr/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi, PID, program, renderAt, session } from "./helpers";

const ON_HUB = ["Powerlifting", "Powerbuilding", "Hypertrophy"];

/** Adds `GET /hub/tags` (by substring) and records the Hub queries. */
function withHub(handlers: Parameters<typeof mockApi>[0] = session) {
  const queries: URLSearchParams[] = [];
  mockApi(handlers);
  const mocked = globalThis.fetch;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!url.startsWith("/api/hub/")) return mocked(url, init);
    const query = new URL(url, "http://x").searchParams;
    if (url.startsWith("/api/hub/tags")) {
      const q = (query.get("q") ?? "").toLowerCase();
      return new Response(JSON.stringify({ tags: ON_HUB.filter((t) => t.toLowerCase().includes(q)) }));
    }
    queries.push(query);
    const body: HubProgramList = { total: 3, matching: 3, programs: [] };
    return new Response(JSON.stringify(body));
  });
  return queries;
}

async function editor(over: Partial<ProgramContent> = {}) {
  const saved = program({ tags: [], description: "", visibility: "PRIVATE", ...over });
  const sent: ProgramContent[] = [];
  withHub({
    ...session,
    [`GET /programs/${PID}`]: () => ({ body: saved }),
    [`PUT /programs/${PID}/content`]: (body) => {
      sent.push(body.program);
      return { body: { ...body.program, editVersion: 2 } };
    },
  });
  const { user } = renderAt(`/programs/${PID}`);
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  return { user, sent };
}

const field = () => screen.getByRole("combobox", { name: /tag/i });
const tags = () =>
  screen.queryAllByRole("button", { name: /^Remove tag / }).map((b) => b.getAttribute("aria-label")!.slice(11));
const options = () => {
  const list = screen.queryByRole("listbox", { name: "Tags on the Hub" });
  return list ? within(list).queryAllByRole("option").map((o) => o.textContent) : [];
};

describe("tags while editing (FR-018 to FR-021)", () => {
  it("adds by Enter and comma, and saves them in order", async () => {
    const { user, sent } = await editor();
    expect(screen.getByText("Up to 5 tags. Press Enter or comma to add one.")).toBeInTheDocument();
    await user.type(field(), "Volume{Enter}4 days,");
    expect(tags()).toEqual(["Volume", "4 days"]);
    expect(field()).toHaveValue("");
    expect(screen.getByText("2 of 5 tags. Press Enter or comma to add one.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(sent[0]?.tags).toEqual(["Volume", "4 days"]));
  });

  it("offers suggestions and Create, picked by arrows or a click", async () => {
    const { user } = await editor();
    await user.type(field(), "pow");
    await waitFor(() => expect(options()).toEqual(["Powerlifting", "Powerbuilding", "Create “pow”"]));
    expect(screen.getByText("Tags on the Hub")).toBeInTheDocument();
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(tags()).toEqual(["Powerbuilding"]);

    await user.type(field(), "pow");
    // A tag already added is not offered again.
    await waitFor(() => expect(options()).toEqual(["Powerlifting", "Create “pow”"]));
    await user.click(screen.getByRole("option", { name: "Create “pow”" }));
    expect(tags()).toEqual(["Powerbuilding", "pow"]);
  });

  it("uses the Hub's spelling, never repeats, and has no Create for an exact match", async () => {
    const { user } = await editor();
    await user.type(field(), "hypertrophy");
    await waitFor(() => expect(options()).toEqual(["Hypertrophy"]));
    await user.type(field(), ",");
    expect(tags()).toEqual(["Hypertrophy"]);
    await user.type(field(), " HYPERTROPHY {Enter}");
    expect(tags()).toEqual(["Hypertrophy"]);
    expect(field()).toHaveValue("");
  });

  it("closes on Escape and removes the last tag on Backspace in an empty field", async () => {
    const { user } = await editor({ tags: ["A", "B"] });
    await user.type(field(), "pow");
    await screen.findByRole("option", { name: "Powerlifting" });
    await user.keyboard("{Escape}");
    expect(options()).toEqual([]);
    expect(field()).toHaveValue("pow");
    await user.clear(field());
    await user.keyboard("{Backspace}");
    expect(tags()).toEqual(["A"]);
    await user.click(screen.getByRole("button", { name: "Remove tag A" }));
    expect(tags()).toEqual([]);
  });

  it("accepts no more than 5", async () => {
    const { user } = await editor({ tags: ["A", "B", "C", "D", "E"] });
    expect(screen.getByText("5 of 5 tags. Remove one to add another.")).toBeInTheDocument();
    expect(field()).toHaveAttribute("readonly");
    await user.type(field(), "F{Enter}");
    expect(tags()).toHaveLength(5);
  });

  it("edits the description with a counter to 160", async () => {
    const { user, sent } = await editor({ description: "Old" });
    const box = screen.getByRole("textbox", { name: "Description" });
    expect(box).toHaveAttribute("maxlength", "160");
    expect(screen.getByText("3/160")).toBeInTheDocument();
    await user.clear(box);
    await user.type(box, "New plan");
    expect(screen.getByText("8/160")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(sent[0]?.description).toBe("New plan"));
  });
});

describe("tags and description while viewing (FR-022)", () => {
  it.each(["OWNER", "FULL", "VIEW_COPY", "TRAINEE", "VISITOR", "FORMER_COACH"] as ProgramRole[])(
    "are shown to %s",
    async (role) => {
      withHub({
        ...session,
        [`GET /programs/${PID}`]: () => ({
          body: program({ tags: ["Strength"], description: "Heavy <b>", access: { role, coach: null, trainee: null } }),
        }),
      });
      renderAt(`/programs/${PID}`);
      expect(await screen.findByText("Heavy <b>")).toBeInTheDocument();
      expect(within(screen.getByRole("list", { name: "Tags" })).getByText("Strength")).toBeInTheDocument();
      expect(screen.queryByRole("combobox", { name: /tag/i })).not.toBeInTheDocument();
    },
  );
});

describe("the Hub filter (FR-046, FR-047)", () => {
  const filter = () => screen.findByRole("combobox", { name: "Filter by tag" });

  it("accepts only suggestions and keeps them in the address", async () => {
    const queries = withHub();
    const { user, router } = renderAt("/hub?sort=stars");
    expect(await screen.findByText("Optional. Add one or more tags to narrow the results.")).toBeInTheDocument();
    await user.type(await filter(), "nothing{Enter},");
    expect(tags()).toEqual([]);
    expect(options()).toEqual([]);

    await user.clear(await filter());
    await user.type(await filter(), "pow");
    await waitFor(() => expect(options()).toEqual(["Powerlifting", "Powerbuilding"]));
    await user.keyboard("{Enter}");
    expect(tags()).toEqual(["Powerlifting"]);
    await user.type(await filter(), "hypertrophy");
    await screen.findByRole("option", { name: "Hypertrophy" });
    await user.type(await filter(), ",");
    expect(tags()).toEqual(["Powerlifting", "Hypertrophy"]);
    expect(screen.getByText("Showing programs that have all of these tags.")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?sort=stars&tag=Powerlifting&tag=Hypertrophy");
    await waitFor(() => expect(queries.at(-1)!.getAll("tag")).toEqual(["Powerlifting", "Hypertrophy"]));
  });

  it("restores them from the address and clears them with the search", async () => {
    const queries = withHub();
    const mocked = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) =>
      url.startsWith("/api/hub/programs") && url.includes("tag=")
        ? (await mocked(url, init), new Response(JSON.stringify({ total: 3, matching: 0, programs: [] })))
        : mocked(url, init),
    );
    const { user, router } = renderAt("/hub?q=x&tag=Power&tag=power&sort=name");
    await screen.findByText("No programs match");
    expect(tags()).toEqual(["Power"]);
    expect(queries[0]!.getAll("tag")).toEqual(["Power"]);
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(router.state.location.search).toBe("?sort=name"));
    expect(tags()).toEqual([]);
  });
});
