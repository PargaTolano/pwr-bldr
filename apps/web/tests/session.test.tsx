import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { useLogin } from "../src/api/auth";
import { mockApi } from "./helpers";

async function logInAs(id: string) {
  mockApi({ "POST /auth/login": () => ({ body: { user: { id, email: "b@example.com" } } }) });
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
