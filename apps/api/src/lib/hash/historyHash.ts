import { createHash } from "node:crypto";
import { canonicalJson } from "./canonicalJson";

/** The program's id keeps identical programs of one owner apart (R-08). */
export function historyHash(entry: {
  programId: string;
  content: unknown;
  ownerId: string;
  prevHash: string | null;
}): string {
  const { programId, content, ownerId, prevHash } = entry;
  return createHash("sha256")
    .update(canonicalJson({ programId, content, ownerId, prevHash }))
    .digest("hex");
}
