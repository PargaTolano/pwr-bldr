/** "December 31, 2026", as the API writes dates in its own messages. */
export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
