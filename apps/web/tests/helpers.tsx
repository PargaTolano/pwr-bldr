import type { Block, ProgramContent } from "@pwr-bldr/shared";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";
import { createQueryClient } from "../src/App";
import { routes } from "../src/routes";

type Handler = (body: any) => { status?: number; body?: unknown };

/** Answers API calls from a table of "METHOD /path" handlers. */
export function mockApi(handlers: Record<string, Handler>) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = url.replace(/^\/api/, "").split("?")[0];
    const key = `${init.method} ${path}`;
    calls.push(key);
    const handler = handlers[key];
    const { status = 200, body } = handler
      ? handler(typeof init.body === "string" ? JSON.parse(init.body) : init.body)
      : { status: 404, body: { message: "Not found." } };
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  });
  return calls;
}

export const session: Record<string, Handler> = {
  "GET /auth/me": () => ({ body: { user: { id: "u", email: "a@example.com", handle: "a" } } }),
  "GET /programs": () => ({ body: [] }),
};

export function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, user: userEvent.setup() };
}

export const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const PID = uid(100);

export const block = (over: Partial<Block> = {}): Block => ({
  id: uid(10),
  title: "Main lift",
  notes: "",
  columns: [
    { clientId: uid(2), name: "Reps", type: "REPS" },
    { clientId: uid(3), name: "%1RM", type: "PERCENTAGE" },
    { clientId: uid(4), name: "Weight", type: "WEIGHT" },
    { clientId: uid(5), name: "RPE", type: "RPE" },
  ],
  exercises: [],
  ...over,
});

export const program = (over: Partial<ProgramContent> = {}): ProgramContent => ({
  id: PID,
  version: 1,
  editVersion: 1,
  access: { role: "OWNER", coach: null, trainee: null },
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  name: "Strength",
  unitSystem: "METRIC",
  dayLabeling: "NUMBERED",
  oneRepMaxes: [],
  weeks: [
    {
      id: uid(20),
      days: [
        { id: uid(21), type: "TRAINING", blocks: [block()] },
        { id: uid(22), type: "REST", blocks: [] },
      ],
    },
  ],
  ...over,
});

export const SQUAT = uid(901);
export const PLANK = uid(902);

export const withExercises = (exercises: Block["exercises"], over: Partial<ProgramContent> = {}) =>
  program({
    weeks: [{ id: uid(20), days: [{ id: uid(21), type: "TRAINING", blocks: [block({ exercises })] }] }],
    ...over,
  });

export async function openEditor(saved: ProgramContent, handlers: Record<string, Handler> = {}) {
  const calls = mockApi({
    ...session,
    [`GET /programs/${PID}`]: () => ({ body: saved }),
    ...handlers,
  });
  const view = renderAt(`/programs/${PID}`);
  await view.user.click(await screen.findByRole("button", { name: "Edit" }));
  return { ...view, calls };
}
