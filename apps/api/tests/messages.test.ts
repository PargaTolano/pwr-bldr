import { afterEach, describe, expect, it, vi } from "vitest";
import { sendAlert } from "../src/lib/mail/mailer";
import { alert, confirmEmail } from "../src/lib/mail/messages";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("emails", () => {
  it("say what changed, when, and what to do", () => {
    const message = alert("Your password was changed", new Date("2026-12-20T09:30:00Z"));
    expect(message.subject).toBe("Your password was changed");
    expect(message.text).toContain("Your password was changed on 2026-12-20 09:30 UTC.");
    expect(message.text).toContain("If it was not you");
    expect(message.html).toContain("Your password was changed on 2026-12-20 09:30 UTC.");
  });

  it("escape what goes into HTML", () => {
    expect(alert("<b>x</b>").html).not.toContain("<b>");
  });

  it("link to the confirm page", () => {
    vi.stubEnv("APP_URL", "https://app.example");
    expect(confirmEmail("abc").text).toContain("https://app.example/confirm-email?token=abc");
  });

  it("only log an alert that cannot be sent", async () => {
    vi.stubEnv("SMTP_HOST", "127.0.0.1");
    vi.stubEnv("SMTP_PORT", "1");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(sendAlert("a@example.com", alert("Your password was changed"))).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledOnce();
  });
});
