export { handleFromEmail } from "@pwr-bldr/shared";

/** Initials for an avatar: two letters for the session bar ("CO"), one for trainee rows ("T"). */
export function initials(handle: string, count: 1 | 2): string {
  const name = handle.replace(/^@/, "");
  return name.slice(0, count).toUpperCase();
}
