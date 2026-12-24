/** Which conflict a 409 is, so that the web can tell them apart (009 research R6). */
export type ErrorCode =
  | "PROGRAM_CHANGED"
  | "ALREADY_PUBLISHED"
  | "COACHING_ACTIVE"
  | "COACHING_ENDED"
  | "REQUEST_PENDING"
  | "REQUEST_RESOLVED";
