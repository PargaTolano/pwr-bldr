// Is a password in a known breach? Have I Been Pwned's range API (008 research R9): only the first 5
// characters of its SHA-1 leave the system.
import { createHash } from "node:crypto";

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** False when the service cannot be reached or takes over 2 seconds (FR-033). */
export async function isBreached(password: string, fetcher: Fetcher = fetch): Promise<boolean> {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  const base = process.env.BREACH_CHECK_URL ?? "https://api.pwnedpasswords.com/range/";
  try {
    const response = await fetcher(base + hash.slice(0, 5), {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return false;
    const rest = hash.slice(5);
    // Padding lines have a count of 0.
    return (await response.text()).split("\n").some((line) => {
      const [suffix, count] = line.trim().split(":");
      return suffix === rest && Number(count) > 0;
    });
  } catch {
    return false;
  }
}
