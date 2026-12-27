/** Which conflict a 409 is, so that the web can tell them apart (009 research R6). */
export type ErrorCode =
  // Accounts (008 contracts/api.md).
  | "account_not_moved"
  | "confirm_identity"
  | "email_not_confirmed"
  | "link_expired"
  | "not_configured"
  | "phone_required"
  | "second_step_required"
  | "wait"
  // Programs and coaching (009).
  | "PROGRAM_CHANGED"
  | "ALREADY_PUBLISHED"
  | "COACHING_ACTIVE"
  | "COACHING_ENDED"
  | "REQUEST_PENDING"
  | "REQUEST_RESOLVED";
