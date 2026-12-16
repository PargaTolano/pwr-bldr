import { createHash } from "node:crypto";
import { canonicalJson } from "./canonicalJson";

export function historyHash(entry: {
  content: unknown;
  ownerId: string;
  prevHash: string | null;
}): string {
  const { content, ownerId, prevHash } = entry;
  return createHash("sha256")
    .update(canonicalJson({ content, ownerId, prevHash }))
    .digest("hex");
}
