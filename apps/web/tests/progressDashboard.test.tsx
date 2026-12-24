import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { cloneElement, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderAt, session, uid } from "./helpers";

// jsdom has no layout, so the responsive container would draw nothing; give it a size.
vi.mock("recharts", async (original) => ({
  ...(await original<typeof import("recharts")>()),
  ResponsiveContainer: ({ children }: { children: ReactElement<object> }) =>
    cloneElement(children, { width: 800, height: 300 } as object),
}));

const BENCH = uid(1);
const SQUAT = uid(2);

const period = (start: string, over: Record<string, unknown> = {}) => ({
  start,
  partial: false,
  sessions: 0,
  completed: 0,
  attempted: 0,
  e1rm: null,
  volumeKg: null,
  volumeChange: null,
  topSet: null,
  totalReps: null,
  distanceM: null,
  timeS: null,
  powerW: null,
  rpe: null,
  prescribedRpe: null,
  ...over,
});

const fixture = {
  window: { from: "2026-09-28", to: "2026-12-20", previous: { from: "2026-07-06", to: "2026-09-27" } },
  summary: {
    sessions: 36, completed: 443, performed: 483,
    e1rm: 118.4, e1rmChange: 14.4, volumeKg: 137600, volumeChange: 12.1,
    completionRate: 91.7, completionChange: 3, rpe: 7.6, prescribedRpe: 7.4,
  },
  periods: [
    period("2026-11-30", { sessions: 3, completed: 40, attempted: 3, e1rm: 110, volumeKg: 14100, topSet: { weightKg: 100, reps: 5 }, totalReps: 200, rpe: 8, prescribedRpe: 7.5 }),
    period("2026-12-07", { sessions: 3, completed: 42, attempted: 0, e1rm: 118.4, volumeKg: 14100, volumeChange: 0, topSet: { weightKg: 102.5, reps: 5 }, totalReps: 210, rpe: 8.1, prescribedRpe: 7.8 }),
    period("2026-12-14", { sessions: 3, completed: 40, attempted: 3, e1rm: 112, volumeKg: 13600, volumeChange: -3.5, topSet: { weightKg: 100, reps: 5 }, totalReps: 205 }),
    period("2026-12-21"),
  ],
};

let urls: string[] = [];

function stub(exercises = [{ exerciseId: BENCH, name: "Barbell Bench Press", metrics: ["volume", "topSet", "reps"] }, { exerciseId: SQUAT, name: "Squat", metrics: ["reps"] }], data: unknown = fixture) {
  urls = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = url.replace(/^\/api/, "");
    urls.push(path);
    const body =
      path === "/auth/me" ? { user: { id: "u", email: "a@example.com", handle: "a" } }
      : path === "/programs" ? []
      : path.startsWith("/progress/exercises") ? { exercises }
      : path.startsWith("/progress?") ? data
      : { message: "Not found." };
    const status = path.startsWith("/auth/me") || path === "/programs" || path.startsWith("/progress") ? 200 : 404;
    void init;
    return new Response(JSON.stringify(body), { status });
  });
}
const progressUrls = () => urls.filter((u) => u.startsWith("/progress?"));
const last = () => new URLSearchParams(progressUrls().at(-1)!.split("?")[1]);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T12:00:00"));
});
afterEach(() => vi.useRealTimers());

async function open(path = "/progress") {
  const view = renderAt(path);
  await screen.findByText(/^\d+ sessions · /);
  return view;
}

describe("own dashboard (US1)", () => {
  it("lists the API's exercises and defaults to the first", async () => {
    stub();
    await open();
    const select = screen.getByLabelText("Exercise") as HTMLSelectElement;
    expect([...select.options].map((o) => o.textContent)).toEqual(["Barbell Bench Press", "Squat"]);
    expect(select.value).toBe(BENCH);
    expect(last().get("exerciseId")).toBe(BENCH);
  });

  it("reads the header as sessions, sets and the window", async () => {
    stub();
    await open();
    expect(screen.getByText("36 sessions · 443 of 483 sets completed · Sep 28 – Dec 20, 2026")).toHaveClass("max-md:hidden");
    // The mobile frame draws a shorter line.
    expect(screen.getByText("Sep 28 – Dec 20, 2026 · 36 sessions")).toHaveClass("md:hidden");
  });

  it("has no edit controls", async () => {
    stub();
    await open();
    expect(screen.queryByRole("button", { name: /edit|save|delete|add/i })).toBeNull();
  });

  it("shows the empty message without Show all time when there are no performed sets", async () => {
    stub([]);
    renderAt("/progress");
    expect(await screen.findByText("No sets logged in this window")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show all time" })).toBeNull();
    expect(screen.getByLabelText("Exercise")).toBeDisabled();
  });

  it("offers Show all time for an empty window and sets the range to All", async () => {
    const empty = { ...fixture, summary: { ...fixture.summary, performed: 0, completed: 0, sessions: 0 } };
    stub(undefined, empty);
    const { user } = renderAt("/progress");
    await user.click(await screen.findByRole("button", { name: "Show all time" }));
    await waitFor(() => expect(last().get("all")).toBe("true"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Show all time" })).toBeNull());
  });
});

describe("filters (US2)", () => {
  it("quick ranges set From and To ending today", async () => {
    stub();
    const { user } = await open();
    expect(last().get("from")).toBe("2026-09-28"); // 12W default
    await user.click(screen.getByRole("tab", { name: "4W" }));
    await waitFor(() => expect(last().get("from")).toBe("2026-11-23"));
    expect(last().get("to")).toBe("2026-12-20");
    expect(screen.getByLabelText("From")).toHaveValue("2026-11-23");
    expect(screen.getByLabelText("To")).toHaveValue("2026-12-20");
  });

  it("editing From clears the range selection", async () => {
    stub();
    await open();
    expect(screen.getByRole("tab", { name: "12W", selected: true })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-11-01" } });
    await waitFor(() => expect(screen.queryByRole("tab", { selected: true, name: "12W" })).toBeNull());
    expect(screen.getAllByRole("tab", { selected: true }).map((t) => t.textContent)).not.toContain("12W");
  });

  it("shows the shared schema's error and sends no request when From is not before To", async () => {
    stub();
    await open();
    const before = progressUrls().length;
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-20" } });
    expect(await screen.findByText("From must be before To")).toBeInTheDocument();
    expect(screen.getByLabelText("From")).toHaveAttribute("aria-invalid", "true");
    expect(progressUrls().length).toBe(before);
    expect(screen.getByText(/^36 sessions/)).toBeInTheDocument(); // last valid results stay
  });

  it("refuses a window over ten years with its own message", async () => {
    stub();
    await open();
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2010-01-01" } });
    expect(await screen.findByText("Choose a window of 10 years or less.")).toBeInTheDocument();
  });

  it("changes the period labels with the aggregate", async () => {
    stub();
    const { user } = await open();
    const table = () => screen.getByRole("table", { name: "Week by week" });
    expect(within(table()).getByText("Dec 14")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Monthly" }));
    expect(await screen.findByRole("table", { name: "Month by month" })).toBeInTheDocument();
    expect(last().get("granularity")).toBe("month");
  });

  it("switches weight units for display only, and keeps the choice on the device", async () => {
    stub();
    await open();
    expect(screen.getAllByText("118.4 kg").length).toBeGreaterThan(0);
    const before = progressUrls().length;
    fireEvent.change(screen.getByLabelText("Weight unit"), { target: { value: "lbs" } });
    expect(await screen.findAllByText("261.0 lbs")).not.toHaveLength(0); // 118.4 kg
    expect(progressUrls().length).toBe(before);
    expect(window.localStorage.getItem("pwr-bldr:display:u")).toContain("lbs");
  });

  it("keeps the filters in the query string across a reload", async () => {
    stub();
    await open(`/progress?exercise=${SQUAT}&by=month&range=6M`);
    expect(screen.getByLabelText("Exercise")).toHaveValue(SQUAT);
    expect(screen.getByRole("tab", { name: "6M", selected: true })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Monthly", selected: true })).toBeInTheDocument();
    expect(last().get("from")).toBe("2026-06-21");
  });
});

describe("tiles and charts (US3)", () => {
  it("shows the four tiles with their changes", async () => {
    stub();
    await open();
    const tiles = screen.getByRole("heading", { name: "Progress" }).closest("[data-slot=progress-dashboard]")!.querySelector("[data-slot=stat-tiles]") as HTMLElement;
    expect(within(tiles).getByText("118.4 kg")).toBeInTheDocument();
    expect(within(tiles).getByText("+14.4 kg")).toHaveClass("text-primary");
    expect(within(tiles).getByText("in window")).toBeInTheDocument();
    expect(within(tiles).getByText("137.6 t")).toBeInTheDocument();
    expect(within(tiles).getByText("+12.1%")).toHaveClass("text-primary");
    // Volume and Sets completed both compare with the prior window.
    expect(within(tiles).getAllByText("vs prior 12 weeks")).toHaveLength(2);
    expect(within(tiles).getByText("92%")).toBeInTheDocument();
    expect(within(tiles).getByText("+3 pts")).toHaveClass("text-primary");
    expect(within(tiles).getByText("7.6")).toBeInTheDocument();
    // Harder than planned is a warning.
    expect(within(tiles).getByText("+0.2")).toHaveClass("text-warning");
    expect(within(tiles).getByText("vs plan 7.4")).toBeInTheDocument();
  });

  it("keeps the 1RM change for All and reads the other changes as a dash", async () => {
    const summary = { ...fixture.summary, volumeChange: null, completionChange: null };
    stub(undefined, { ...fixture, window: { ...fixture.window, previous: null }, summary });
    await open("/progress?range=All");
    const tiles = document.querySelector("[data-slot=stat-tiles]") as HTMLElement;
    expect(within(tiles).getByText("+14.4 kg")).toBeInTheDocument();
    expect(within(tiles).getAllByText("—")).toHaveLength(2);
    expect(within(tiles).queryByText(/vs prior/)).toBeNull();
  });

  it("titles the charts after the aggregate", async () => {
    stub();
    const { user } = await open();
    expect(screen.getByRole("heading", { name: "Volume load by week" })).toBeInTheDocument();
    expect(screen.getByText("Sum of performed reps × weight, in tonnes")).toBeInTheDocument();
    expect(screen.getByText("Weekly average")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Daily" }));
    expect(await screen.findByText("Daily average")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Monthly" }));
    expect(await screen.findByText("Monthly average")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Volume load by month" })).toBeInTheDocument();
  });

  it("labels the best estimated 1RM on its chart", async () => {
    stub();
    await open();
    expect(screen.getByText("Best 118.4 kg")).toBeInTheDocument();
  });

  it("reads volume as k lb in lbs", async () => {
    stub();
    await open();
    fireEvent.change(screen.getByLabelText("Weight unit"), { target: { value: "lbs" } });
    expect(await screen.findByText("303.4 k lb")).toBeInTheDocument();
  });

  it("offers only the supported metrics", async () => {
    stub();
    await open();
    const menu = screen.getByLabelText("Metric") as HTMLSelectElement;
    expect([...menu.options].map((o) => o.textContent)).toEqual(["Volume load", "Top set weight", "Total reps"]);
  });

  it("opens the bar tooltip on hover and on keyboard focus", async () => {
    stub();
    await open();
    const bar = screen.getByRole("img", { name: "WEEK OF DEC 7: 14.1 t" });
    fireEvent.mouseEnter(bar);
    let tip = screen.getByRole("tooltip");
    expect(within(tip).getByText("WEEK OF DEC 7")).toBeInTheDocument();
    expect(within(tip).getByText("14.1 t")).toBeInTheDocument();
    expect(within(tip).getByText(/vs previous/)).toBeInTheDocument();
    expect(within(tip).getByText("Sets").nextSibling).toHaveTextContent("42");
    fireEvent.mouseLeave(screen.getByRole("img", { name: "WEEK OF DEC 7: 14.1 t" }));
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.focus(screen.getByRole("img", { name: "WEEK OF DEC 14: 13.6 t" }));
    tip = screen.getByRole("tooltip");
    expect(within(tip).getByText("−3.5%", { exact: false })).toBeInTheDocument();
  });

  it("draws empty periods as gaps, not zero", async () => {
    stub();
    await open();
    expect(screen.queryByRole("img", { name: /WEEK OF DEC 21/ })).toBeNull();
  });
});

describe("breakdown table (US4)", () => {
  it("lists every period newest first with the drawn columns", async () => {
    stub();
    await open();
    const table = screen.getByRole("table", { name: "Week by week" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Week", "Sessions", "Sets", "Volume", "vs previous", "Top set", "Est. 1RM", "Avg RPE",
    ]);
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(4);
    expect(within(rows[0]!).getByText("Dec 21")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("Dec 14")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("40/43")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("13.6 t")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("−3.5%")).toHaveClass("text-warning");
    // Numbers are right-aligned; calculated ones always have one decimal.
    expect(within(rows[1]!).getByText("112.0 kg")).toHaveClass("text-right", "text-code");
    expect(within(rows[1]!).getByText("100 kg × 5")).toBeInTheDocument();
  });

  it("reads missing values as a dash, never 0", async () => {
    stub();
    await open();
    const table = screen.getByRole("table", { name: "Week by week" });
    const empty = within(table).getAllByRole("row")[1]!;
    const cells = within(empty).getAllByRole("cell").map((c) => c.textContent);
    expect(cells).toEqual(["Dec 21", "—", "—", "—", "—", "—", "—", "—"]);
  });

  it("keeps only Period, Volume, vs previous and Est. 1RM on small screens", async () => {
    stub();
    await open();
    const table = screen.getByRole("table", { name: "Week by week" });
    const hidden = within(table).getAllByRole("columnheader").filter((h) => h.className.includes("max-md:hidden")).map((h) => h.textContent);
    expect(hidden).toEqual(["Sessions", "Sets", "Top set", "Avg RPE"]);
  });
});

afterEach(cleanup);
void session;
