import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, renderAt, session } from "./helpers";

const loggedOut = {
  "GET /auth/me": () => ({ status: 401, body: { message: "Please log in to continue." } }),
};

describe("route guard", () => {
  it.each(["/programs", "/programs/abc", "/nowhere"])("sends %s to login without a session", async (path) => {
    mockApi(loggedOut);
    const { router } = renderAt(path);
    await screen.findByRole("heading", { name: "Log in" });
    expect(router.state.location.pathname).toBe("/login");
  });

  it.each(["/login", "/signup"])("sends %s to the list with a session", async (path) => {
    mockApi(session);
    const { router } = renderAt(path);
    await waitFor(() => expect(router.state.location.pathname).toBe("/programs"));
  });

  it("shows the server message for a taken email", async () => {
    mockApi({ ...loggedOut, "POST /auth/register": () => ({ status: 409, body: { message: "This email is already in use." } }) });
    const { user } = renderAt("/signup");
    await user.type(await screen.findByLabelText("Email"), "a@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign up" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This email is already in use.");
  });
});
