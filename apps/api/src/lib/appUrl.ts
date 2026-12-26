// The one public address of the app (008 research R19): Google's callback, links in emails and
// Secure cookies follow it.

export const appUrl = () => process.env.APP_URL ?? "http://localhost:5173";

/** Why the API must not start with the configured address; null when it is fine. */
export function appUrlProblem(): string | null {
  const value = appUrl();
  const url = URL.canParse(value) ? new URL(value) : null;
  const allowed = url?.protocol === "https:" || (url?.protocol === "http:" && url.hostname === "localhost");
  if (allowed && url.origin === value) return null;
  return `APP_URL must be an HTTPS address, or http://localhost with any port, and have no path or final slash: "${value}"`;
}
