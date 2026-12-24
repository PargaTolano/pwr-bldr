import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { useLogin } from "../src/api/auth";
import { mockApi, renderAt } from "./helpers";

async function logInAs(id: string) {
  mockApi({ "POST /auth/login": () => ({ body: { user: { id, email: "b@example.com", handle: "b" } } }) });
  const client = new QueryClient();
  client.setQueryData(["me"], { id: "a", email: "a@example.com" });
  client.setQueryData(["exercises", ""], ["a custom exercise"]);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useLogin(), { wrapper });
  result.current.mutate({ email: "b@example.com", password: "password123" });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  return client.getQueryData(["exercises", ""]);
}

describe("logging in", () => {
  it("drops the cache of a different user (FR-018)", async () => {
    expect(await logInAs("b")).toBeUndefined();
  });

  it("keeps the cache of the same user", async () => {
    expect(await logInAs("a")).toEqual(["a custom exercise"]);
  });
});

describe("a user who was not moved (FR-084)", () => {
  it("is told that the account needs attention", async () => {
    mockApi({
      "GET /auth/me": () => ({ status: 401, body: { message: "Please log in to continue." } }),
      "POST /auth/login": () => ({ status: 403, body: { code: "account_not_moved", message: "x" } }),
    });
    const { user } = renderAt("/login");
    await user.type(await screen.findByLabelText("Email"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your account needs attention before you can log in. Contact the person who runs this server.",
    );
  });
});
