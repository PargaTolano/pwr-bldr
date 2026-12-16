import {
  type Program,
  programContentSchema,
  structureIssues,
  weightIssues,
} from "@pwr-bldr/shared";

export type Errors = Record<string, string>;

/** First message per field path, for example `weeks.0.days.1.blocks.0.rows.2.exerciseId`. */
export function draftErrors(program: Program): Errors {
  const parsed = programContentSchema.safeParse(program);
  // Cross-field rules are run directly too: zod skips them when a basic field is invalid.
  const issues = [
    ...(parsed.success ? [] : parsed.error.issues),
    ...structureIssues(program),
    ...weightIssues(program),
  ];
  const errors: Errors = {};
  for (const issue of issues) errors[issue.path.map(String).join(".")] ??= issue.message;
  return errors;
}

export function serverErrors(fieldErrors: Record<string, string[]> = {}): Errors {
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([path, messages]) => [
      path.replace(/^program\./, ""),
      messages[0] ?? "Invalid value.",
    ]),
  );
}
