import { cloneElement, type ReactElement } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi, renderAt, session, uid } from "./helpers";

vi.mock("recharts", async (original) => ({
  ...(await original<typeof import("recharts")>()),
  ResponsiveContainer: ({ children }: { children: ReactElement<object> }) =>
    cloneElement(children, { width: 800, height: 300 } as object),
}));

const TID = uid(7);
const BENCH = uid(1);
const trainee = (deleted = false) => ({ userId: TID, handle: "trainee", email: "trainee@example.com", deleted });
const period = (start: string) => ({
  start, partial: false, sessions: 1, completed: 4, attempted: 0, e1rm: 100, volumeKg: 4000, volumeChange: null,
  topSet: { weightKg: 100, reps: 5 }, totalReps: 20, distanceM: null, timeS: null, powerW: null, rpe: 8, prescribedRpe: 8,
});
const progress = (deleted: boolean) => ({
  trainee: trainee(deleted),
  window: { from: "2026-09-28", to: "2026-12-20", previous: null },
  summary: { sessions: 1, completed: 4, performed: 4, e1rm: 100, e1rmChange: 0, volumeKg: 4000, volumeChange: null, completionRate: 100, completionChange: null, rpe: 8, prescribedRpe: 8 },
  periods: [period("2026-12-14")],
});

const handlers = (deleted = false) => ({
  ...session,
  [`GET /coaching/trainees/${TID}/progress/exercises`]: () => ({
    body: { trainee: trainee(deleted), exercises: [{ exerciseId: BENCH, name: "Bench", metrics: ["volume"] }] },
  }),
  [`GET /coaching/trainees/${TID}/progress`]: () => ({ body: progress(deleted) }),
  "GET /coaching/trainees": () => ({ body: { isCoach: true, counts: { all: 0, thisWeek: 0, inactive: 0 }, requests: [], trainees: [] } }),
});

describe("coach view of a trainee", () => {
  it("shows @handle, the dashboard and an All trainees button that opens the list", async () => {
    mockApi(handlers());
    const { user, router } = renderAt(`/trainees/${TID}`);
    expect(await screen.findByRole("heading", { name: "@trainee" })).toBeInTheDocument();
    expect(await screen.findByText(/1 sessions · 4 of 4 sets completed/)).toBeInTheDocument();
    expect(screen.getByLabelText("Exercise")).toHaveValue(BENCH);
    expect(screen.getByRole("table", { name: "Week by week" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All trainees" }));
    expect(router.state.location.pathname).toBe("/trainees");
  });

  it("shows 'Trainee not found.' and no data on a 404", async () => {
    mockApi({
      ...session,
      [`GET /coaching/trainees/${TID}/progress/exercises`]: () => ({ status: 404, body: { message: "Trainee not found." } }),
    });
    renderAt(`/trainees/${TID}`);
    expect(await screen.findByText("Trainee not found.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Exercise")).toBeNull();
  });

  it("shows the deleted-trainee notice first", async () => {
    mockApi(handlers(true));
    renderAt(`/trainees/${TID}`);
    expect(await screen.findByText(/@trainee's account has been deleted/)).toBeInTheDocument();
  });

  it("shows no notice for an active trainee", async () => {
    mockApi(handlers(false));
    renderAt(`/trainees/${TID}`);
    await screen.findByRole("heading", { name: "@trainee" });
    expect(screen.queryByText(/account has been deleted/)).toBeNull();
  });
});
