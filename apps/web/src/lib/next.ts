import { localPath } from "@pwr-bldr/shared";
import { useSearchParams } from "react-router";

/**
 * The page a visitor asked for before logging in, from `next` in the address. Only a path of this
 * app is accepted, so that a link cannot send people to another site (009 research R13).
 */
export function useNext(): string | null {
  const [params] = useSearchParams();
  return localPath.safeParse(params.get("next")).data ?? null;
}

/** `path` with the page to go on to, if there is one. */
export const withNext = (path: string, next: string | null) =>
  next ? `${path}?${new URLSearchParams({ next })}` : path;
