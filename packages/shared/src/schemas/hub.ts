import { z } from "zod";
import { tagKey, tagName } from "./program";

export const HUB_PAGE = 8;
export const hubSort = z.enum(["popularity", "stars", "name"]);

/** At most this many suggestions from `GET /hub/tags`. */
export const HUB_TAGS = 8;

/** `tag` of the Hub's address and query: repeatable, and one spelling of each tag counts once. */
const tagFilter = z.preprocess(
  (value) => (value === undefined ? [] : [value].flat()),
  z
    .array(tagName)
    .max(5, "Use at most 5 tags.")
    .transform((tags) => [...new Set(tags.map(tagKey))]),
);

/** `PUT /programs/:id/rating`: whole stars, 1 to 5. */
export const ratingInput = z.object({ stars: z.number().int().min(1).max(5) });

export const hubTagsQuery = z.object({ q: z.string().trim().max(24).default("") });

/** `GET /hub/programs` (009 contracts/api.md). */
export const hubQuery = z.object({
  tag: tagFilter,
  q: z.string().trim().max(100).default(""),
  sort: hubSort.default("popularity"),
  /** An author's handle, without "@" and in any letter case. */
  by: z.string().max(320).optional(),
  offset: z.coerce.number().int().min(0).default(0),
});

export type HubSort = z.infer<typeof hubSort>;
export type HubQuery = z.infer<typeof hubQuery>;

export interface HubTags {
  tags: string[];
}

/** What a program card shows. */
export interface ProgramCardData {
  id: string;
  name: string;
  description: string;
  tags: string[];
  average: number | null;
  copies: number;
  weeks: number;
  daysPerWeek: number;
}

export interface HubProgram extends ProgramCardData {
  author: { handle: string; deleted: boolean };
}

export interface HubProgramList {
  /** All public programs. */
  total: number;
  /** Those the search matches. */
  matching: number;
  programs: HubProgram[];
}
