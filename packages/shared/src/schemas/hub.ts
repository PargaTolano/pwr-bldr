import { z } from "zod";

export const HUB_PAGE = 8;
export const hubSort = z.enum(["popularity", "stars", "name"]);

/** `GET /hub/programs` (009 contracts/api.md). */
export const hubQuery = z.object({
  q: z.string().trim().max(100).default(""),
  sort: hubSort.default("popularity"),
  offset: z.coerce.number().int().min(0).default(0),
});

export type HubSort = z.infer<typeof hubSort>;
export type HubQuery = z.infer<typeof hubQuery>;

export interface HubProgram {
  id: string;
  name: string;
  description: string;
  tags: string[];
  average: number | null;
  copies: number;
  weeks: number;
  daysPerWeek: number;
  author: { handle: string; deleted: boolean };
}

export interface HubProgramList {
  /** All public programs. */
  total: number;
  /** Those the search matches. */
  matching: number;
  programs: HubProgram[];
}
